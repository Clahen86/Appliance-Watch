"""One machine: listens to its power (and door, switch, energy meter), runs the detector, learns, tells."""

from __future__ import annotations

from datetime import datetime, timedelta
from functools import partial
import logging
import time
from typing import TYPE_CHECKING, Any
import uuid

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import EVENT_HOMEASSISTANT_STOP, STATE_ON, STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import Event, EventStateChangedData, HomeAssistant, callback
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.event import async_call_later, async_track_state_change_event, async_track_time_interval
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from . import learning, native, prices
from .const import (
    CONF_FINISH_DRY,
    CONF_NATIVE,
    KIND_WORDS,
    CONF_DOOR,
    CONF_SPEAKER,
    CONF_ENERGY,
    CONF_KIND,
    CONF_POWER,
    CONF_SWITCH,
    CYCLES_KEPT,
    FINISHED_KEEP_S,
    DOMAIN,
    EVENT_ALERT,
    EVENT_EMPTIED,
    EVENT_FINISHED,
    EVENT_INTERRUPTED,
    EVENT_STARTED,
    AUTO_EMPTY,
    KIND_DRYER,
    KIND_OTHER,
    KIND_WASHER,
    PROFILES,
    SET_CHEAP,
    SET_FINISH_AFTER_DRY,
    SET_NOTIFY_START,
    SET_REMIND,
    SIGNAL_UPDATE,
    STATE_FINISHED,
    STATE_FINISHING,
    STATE_OFF,
    STATE_RUNNING,
    WATCH_KINDS,
)
from .detector import Detector
from .watcher import Watcher
from .speaker import spoken_money, spoken_wait
from .texts import ICONS, TEXT, duration, money, t

if TYPE_CHECKING:
    from .hub import Hub

_LOGGER = logging.getLogger(__name__)
TICK = timedelta(seconds=30)
SAVE_EVERY = 300
STALE_S = 60 * 60  # a machine working hard whose reading hasn't moved for an hour: the reading has frozen, not the machine
STALE_W = 200.0
STALE_KINDS = ("washer", "dryer", "dishwasher", "washer_dryer")  # never steady for an hour; a cooker or charger may well be
INTERRUPTED = ("power_lost", "timeout")  # ended without being done: never told as "done"


class Machine:
    def __init__(self, hass: HomeAssistant, entry: ConfigEntry, hub: Hub) -> None:
        self.hass, self.entry, self.hub = hass, entry, hub
        self.store: Store[dict[str, Any]] = Store(hass, 1, f"{DOMAIN}.{entry.entry_id}")
        self.cycles: list[dict[str, Any]] = []
        self.programs: dict[str, dict[str, Any]] = {}
        self.findings: list[dict[str, Any]] = []
        self.detector = Detector(self.profile)
        # A freezer or a dehumidifier runs all the time: watched for trouble instead of cycles (watcher.py).
        self.watcher = Watcher(self.kind, self.profile.active_w) if self.kind in WATCH_KINDS else None
        self.live_program: str | None = None
        self.live_score = 0.0
        self.finish_time: datetime | None = None
        self.progress: float | None = None
        self.power: float | None = None
        self.cheap: dict[str, Any] | None = None
        self.notified_done: float | None = None  # when the "done" push went out (None: it didn't)
        self.held: dict[str, Any] | None = None  # a push waiting for the quiet hours to end
        self.alert_pushed = False  # the watched machine's alert push went out: then "works again" too
        self.imported = False
        self.deleted: list[float] = []
        self._last_wh = 0.0
        self._saved = 0.0
        self._unsubs: list[Any] = []
        self._remind_cancel: Any = None
        self.remind_at: float | None = None  # when the "still waiting" reminder is due (kept over a restart)
        self.finish_range: tuple[datetime, datetime] | None = None  # early and late finish, from earlier runs
        self.phase: str | None = None  # "paused", "drying", "longer" - what it is doing, when that can be told
        self.care: dict[str, Any] = {}  # task -> {"at_count", "at", "told"}; plus "runs" and "hours" done so far
        self.plan: dict[str, Any] = {}  # "finish_by" ("07:00") and "quiet" (not in the quiet hours) for the cheapest start
        self._learn_task: Any = None
        self._cheap_key: Any = None
        self._stopped = False
        self.native: dict[str, str] = {}  # the machine's own entities: "status", "end", "left", "program"
        self.native_device: str | None = None
        self._native_was: str | None = None
        self._native_tried = 0.0
        self._native_unsub: Any = None

    # ---------- what it is ----------

    @property
    def kind(self) -> str:
        return self.option(CONF_KIND) or KIND_OTHER

    @property
    def profile(self):
        return PROFILES.get(self.kind, PROFILES[KIND_OTHER])

    @property
    def name(self) -> str:
        return self.entry.title

    def option(self, key: str) -> Any:
        # Once the machine's settings were changed, the options hold all of them (a cleared one is gone).
        if key != CONF_POWER and self.entry.options:
            return self.entry.options.get(key)
        return self.entry.data.get(key)

    @property
    def finish_after_drying(self) -> bool:
        """Done when the drying is over: this machine's own choice, else the one in the settings."""
        own = self.option(CONF_FINISH_DRY)
        if own in ("on", "off"):
            return own == "on"
        return bool(self.hub.settings.get(SET_FINISH_AFTER_DRY))

    def apply_finish_after_drying(self) -> None:
        self.detector.finish_after_drying = self.finish_after_drying

    @property
    def state(self) -> str:
        return self.watcher.state if self.watcher else self.detector.state

    @property
    def live(self) -> dict[str, Any] | None:
        return self.detector.cycle if self.detector.confirmed and not self.watcher else None

    def program_name(self, pid: str | None, language: str | None = None) -> str | None:
        if pid is None or (p := self.programs.get(pid)) is None:
            return None
        return p.get("name") or f"{t(self.hass, 'program', language)} {p.get('number', 1)}"

    def learned(self) -> dict[str, list[dict[str, Any]]]:
        """Clean cycles per programme - all the learning comes from these."""
        out: dict[str, list[dict[str, Any]]] = {pid: [] for pid in self.programs}
        for c in self.cycles:
            if c.get("program") in out and c.get("clean"):
                out[c["program"]].append(c)
        return out

    def program_stats(self, pid: str | None) -> dict[str, Any] | None:
        return learning.stats(self.learned().get(pid, [])) if pid else None

    # ---------- start and stop ----------

    async def async_start(self) -> None:
        data = await self.store.async_load() or {}
        self.cycles = data.get("cycles", [])
        self.programs = data.get("programs", {})
        self.findings = data.get("findings", [])
        self.notified_done = data.get("notified_done")
        self.held = data.get("held")
        self.alert_pushed = bool(data.get("alert_pushed"))
        self.imported = bool(data.get("imported"))
        self.remind_at = data.get("remind_at")
        self.care = data.get("care") or {}
        self.plan = data.get("plan") or {}
        if "runs" not in self.care:  # care starts counting from now: nothing is due the day it is set up
            done = [c for c in self.cycles if c.get("end")]
            self.care = {"runs": len(done), "hours": round(sum(c.get("duration", 0) for c in done) / 3600, 1)}
            for task, _every in learning.CARE.get(self.kind, ()):
                self.care[task] = {"at_count": self.care["hours" if task == "service" else "runs"], "at": None}
        self.deleted: list[float] = data.get("deleted", [])
        self.detector.load(data.get("detector"), time.time())
        if self.watcher:
            self.watcher.load(data.get("watcher"), time.time())
            self.imported = True  # nothing to learn from the history: there are no programmes
        self.apply_finish_after_drying()
        self._last_wh = (self.detector.cycle or {}).get("wh", 0.0)
        self._update_quiet()
        power = self.option(CONF_POWER)
        watch = [power] + [e for e in (self.option(CONF_DOOR), self.option(CONF_SWITCH)) if e]
        self._unsubs.append(async_track_state_change_event(self.hass, watch, self._changed))
        self._unsubs.append(async_track_time_interval(self.hass, self._tick, TICK))
        self._find_native()
        self._unsubs.append(self.hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STOP, self._on_stop))
        if (state := self.hass.states.get(power)) is not None:
            w = _watts(state.state, state.attributes)
            if self.watcher:
                self._watched(self.watcher.sample(time.time(), w))
            else:
                self._handle(self.detector.sample(time.time(), w))
        self._update_cheap()
        self._refresh()
        if self.kind in AUTO_EMPTY and self.state == STATE_FINISHED:
            self._auto_empty()  # it was done before the restart: ready again shortly, not waiting 12 hours
        if self.remind_at and self.state == STATE_FINISHED:
            self._remind_later(max(1.0, self.remind_at - time.time()))  # the reminder that was waiting before the restart
        if not self.imported:
            # A new machine learns from the power readings Home Assistant has, once - after that the history is the
            # user's (what they delete stays deleted).
            self._learn_task = self.hass.async_create_background_task(
                self.async_learn_history(), f"{DOMAIN} learn {self.name}")

    async def async_learn_history(self, days: int = 10) -> int:
        """Find the cycles in the recorded power readings and learn from them. Returns how many were added."""
        if "recorder" not in self.hass.config.components:
            return 0
        from homeassistant.components.recorder import get_instance, history

        power = self.option(CONF_POWER)
        start = dt_util.utcnow() - timedelta(days=days)
        try:
            found = await get_instance(self.hass).async_add_executor_job(
                partial(history.state_changes_during_period, self.hass, start, None, power, True)
            )
        except Exception:  # noqa: BLE001 - no history: it learns as it goes
            _LOGGER.debug("No history for %s", power, exc_info=True)
            return 0
        if self._stopped:
            return 0  # removed or reloaded meanwhile: nothing to keep
        now_state = self.hass.states.get(power)
        attrs = now_state.attributes if now_state else {}
        d = Detector(self.profile, self.detector.standby)
        done: dict[float, dict[str, Any]] = {}  # by start: a run that went on after "done" counts once, as the whole run
        gaps: list[float] = []

        def take(events: list[tuple[str, Any]], at: float) -> None:
            for e, c in events:
                if e == "finished":
                    done[c["start"]] = {**c, "_at": at}
                elif e == "resumed":
                    done.pop(c["start"], None)

        last = None
        for st in found.get(power, []):
            ts = st.last_changed.timestamp()
            if last is not None:
                gaps.append(ts - last)
                x = last + 30
                while x < ts:
                    take(d.tick(x), x)
                    x += 30
            take(d.sample(ts, _watts(st.state, attrs)), ts)
            last = ts
        end_t = last or time.time()
        # A run that ended so near the end of the history that it might still have gone on is left out.
        cycles = [c for c in done.values() if end_t - c.pop("_at") >= 20 * 60 or d.state != STATE_FINISHED]
        self._meter_check(gaps)
        taken = [(c["start"], c.get("end") or c["start"]) for c in self.cycles] + [(x, x) for x in self.deleted]
        if self.detector.cycle is not None:
            taken.append((self.detector.cycle["start"], time.time()))
        added = 0
        for c in cycles:
            c = dict(c)
            if any(c["start"] < b + 60 and c["end"] > a - 60 for a, b in taken):
                continue
            c["clean"] = learning.is_clean(c, self.profile)
            if not c["clean"]:
                continue
            pid, score = learning.classify(c, self.learned())
            c.update(id=uuid.uuid4().hex[:12], at=dt_util.utc_from_timestamp(c["end"]).isoformat(), cost=None,
                     program=pid or self._new_program(), score=score, by="history")
            self.cycles.append(c)
            added += 1
        self.cycles.sort(key=lambda c: c["start"])
        self.cycles = self.cycles[-CYCLES_KEPT:]
        self.imported = True
        self._update_quiet()
        self._refresh()
        await self._save()
        _LOGGER.debug("%s: learned %s cycles from history", self.name, added)
        return added

    async def async_stop(self) -> None:
        self._stopped = True
        if self._learn_task is not None and not self._learn_task.done():
            self._learn_task.cancel()  # still going through the history: it mustn't save after the machine is gone
        for unsub in self._unsubs:
            unsub()
        self._unsubs.clear()
        if self._native_unsub:
            self._native_unsub()
            self._native_unsub = None
        if self._remind_cancel:
            self._remind_cancel()
        await self._save()

    async def _on_stop(self, _event: Event) -> None:
        await self._save()

    async def _save(self) -> None:
        self._saved = time.time()
        await self.store.async_save({
            "cycles": self.cycles[-CYCLES_KEPT:], "programs": self.programs, "findings": self.findings,
            "detector": self.detector.dump(), "notified_done": self.notified_done, "imported": self.imported,
            "held": self.held, "alert_pushed": self.alert_pushed, "remind_at": self.remind_at,
            "care": self.care, "plan": self.plan,
            "deleted": self.deleted[-100:], "watcher": self.watcher.dump() if self.watcher else None,
        })

    @callback
    def _schedule_save(self, now: bool = False) -> None:
        if now or time.time() - self._saved > SAVE_EVERY:
            self._saved = time.time()
            self.hass.async_create_task(self._save(), eager_start=False)

    # ---------- inputs ----------

    @callback
    def _changed(self, event: Event[EventStateChangedData]) -> None:
        entity_id = event.data["entity_id"]
        new = event.data["new_state"]
        now = time.time()
        if entity_id == self.option(CONF_POWER) and self.watcher:
            self._watched(self.watcher.sample(now, _watts(new.state, new.attributes) if new else None))
        elif entity_id == self.option(CONF_POWER):
            self._handle(self.detector.sample(now, _watts(new.state, new.attributes) if new else None))
        elif entity_id == self.option(CONF_DOOR) and new is not None:
            self._handle(self.detector.door(now, new.state == STATE_ON))
        elif entity_id == self.option(CONF_SWITCH) and new is not None and new.state == "off":
            self._handle(self.detector.switched_off(now))
        self._refresh()

    # ---------- the machine's own word ----------

    def native_options(self) -> list[dict[str, str]]:
        """Devices that tell a status or a time left - to pick from in the machine's settings."""
        return [{"id": d["id"], "name": d["name"]} for d in self._devices() if native.roles(d["rows"], self.hass.states.get)]

    def _devices(self, only: str | None = None) -> list[dict[str, Any]]:
        ents, devs = er.async_get(self.hass), dr.async_get(self.hass)
        rows: dict[str, list[dict[str, Any]]] = {}
        for e in ents.entities.values():
            if not e.device_id or e.disabled_by or e.domain not in ("sensor", "select") or (only and e.device_id != only):
                continue
            st = self.hass.states.get(e.entity_id)
            rows.setdefault(e.device_id, []).append({
                "entity_id": e.entity_id, "translation_key": e.translation_key,
                "device_class": (st.attributes.get("device_class") if st else None) or e.device_class or e.original_device_class,
                "unit": e.unit_of_measurement})
        out = []
        for did, r in rows.items():
            if (d := devs.async_get(did)) is not None:
                out.append({"id": did, "name": d.name_by_user or d.name or did, "model": d.model, "area": d.area_id, "rows": r})
        return out

    @callback
    def _find_native(self) -> None:
        """Which device is this machine, and which of its entities say what. Looked for again every 10 minutes while
        none is found (the brand's integration may start after this one)."""
        self._native_tried = time.time()
        if self.watcher:
            return
        opt = self.option(CONF_NATIVE)
        found: tuple[str | None, dict[str, str]] = (None, {})
        try:
            if opt and opt != "none":
                devs = self._devices(opt)
                found = (opt, native.roles(devs[0]["rows"], self.hass.states.get)) if devs else (None, {})
            elif opt != "none":
                plug = er.async_get(self.hass).async_get(self.option(CONF_POWER))
                area = plug.area_id if plug else None
                if plug and plug.device_id and area is None and (d := dr.async_get(self.hass).async_get(plug.device_id)):
                    area = d.area_id
                found = native.find(self._devices(), KIND_WORDS.get(self.kind, ()), plug.device_id if plug else None, area,
                                    self.hass.states.get)
        except Exception:  # noqa: BLE001 - never in the way of the power reading
            _LOGGER.debug("No own device found for %s", self.name, exc_info=True)
        if found[1] == self.native:
            return
        if self._native_unsub:
            self._native_unsub()
            self._native_unsub = None
        self.native_device, self.native = found
        if self.native:
            self._native_unsub = async_track_state_change_event(self.hass, list(self.native.values()), self._native_changed)
            self._native_was = native.read(self.native, self.hass.states.get, dt_util.utcnow())["status"]

    @callback
    def _native_changed(self, _event: Event[EventStateChangedData]) -> None:
        now = native.read(self.native, self.hass.states.get, dt_util.utcnow())
        if now["status"] == "done" and self._native_was == "run":
            self._handle(self.detector.device_done(time.time()))
        if now["status"]:
            self._native_was = now["status"]
        self._refresh()

    @callback
    def _tick(self, _now: datetime) -> None:
        if self.watcher:
            self._watched(self.watcher.tick(time.time()))
            self._refresh()
            return
        if not self.native and time.time() - self._native_tried > 600:
            self._find_native()
        if self._stale():
            self._handle(self.detector.sample(time.time(), None))  # a frozen reading: no more energy counted on it
        self._handle(self.detector.tick(time.time()))
        self._update_cheap()
        self._refresh()
        if self.state != STATE_OFF:
            self._schedule_save()

    def _stale(self) -> bool:
        """The reading says it works hard, but hasn't moved (or been reported) for an hour: the plug has frozen."""
        w = self.detector.w
        if self.kind not in STALE_KINDS or w is None or w < max(STALE_W, self.profile.active_w) \
                or self.state not in (STATE_RUNNING, STATE_FINISHING):
            return False
        st = self.hass.states.get(self.option(CONF_POWER))
        if st is None:
            return False
        seen = getattr(st, "last_reported", None) or st.last_updated
        return (dt_util.utcnow() - seen).total_seconds() >= STALE_S

    def _meter_check(self, gaps: list[float]) -> None:
        """How often the reading comes: one that reports only every few minutes makes "done" come late - said once."""
        from statistics import median

        busy = [g for g in gaps if g < 3600]
        if len(busy) < 50:
            return
        every = median(busy)
        self.findings = [f for f in self.findings if f["kind"] != "slow_meter"]
        if every > 180:
            self.findings.append({"kind": "slow_meter", "at": dt_util.utcnow().isoformat(), "minutes": round(every / 60)})

    @callback
    def async_still_running(self) -> None:
        """One tap: "it isn't done" - the run goes on, and the rest it took is learned as a pause."""
        self._handle(self.detector.still_running(time.time()))
        self._refresh()

    @callback
    def async_emptied(self) -> None:
        self._handle(self.detector.emptied(time.time()))
        self._refresh()

    @callback
    def async_force_finish(self) -> None:
        self._handle(self.detector.force_finish(time.time()))
        self._refresh()

    # ---------- what happened ----------

    @callback
    def _handle(self, events: list[tuple[str, Any]]) -> None:
        for kind, cycle in events:
            if kind == "started":
                self._started(cycle)
            elif kind == "finished":
                self._finished(cycle)
            elif kind == "resumed":
                self._resumed(cycle)
            elif kind == "emptied":
                self._emptied(cycle)
            elif kind == "false_start":
                self.live_program, self._last_wh = None, 0.0

    @callback
    def _watched(self, events: list[tuple[str, Any]]) -> None:
        """A watched machine: an alert when something is wrong, and word when it works again."""
        for what, reason in events:
            if what == "ready":  # a hot tub: warm - good news, not an alarm (it waits for the quiet hours to end)
                self.hass.bus.async_fire(EVENT_FINISHED, {"entry_id": self.entry.entry_id, "name": self.name, "kind": self.kind,
                                                          "reason": "ready"})
                self.hass.async_create_task(self.hub.async_notify(
                    self, t(self.hass, f"done_title_{self.kind}", icon=ICONS.get(self.kind, ""), name=self.name),
                    t(self.hass, f"ready_{self.kind}", name=self.name), hold="done"), eager_start=False)
                self._schedule_save(True)
                continue
            self.hass.bus.async_fire(EVENT_ALERT, {"entry_id": self.entry.entry_id, "name": self.name, "kind": self.kind,
                                                   "reason": reason, "ok": what == "ok"})
            key = (f"alert_{reason}_{self.kind}" if f"alert_{reason}_{self.kind}" in TEXT["en"] else f"alert_{reason}") \
                if what == "alert" else "alert_ok"
            title = t(self.hass, f"{key}_title", icon=ICONS.get(self.kind, ""), name=self.name)
            if what == "alert":  # an alarm goes at once, also at night
                self.hass.async_create_task(self._push_alert(title, t(self.hass, key, name=self.name)), eager_start=False)
            elif self.alert_pushed:  # "works again" only to those told it didn't (same tag: it replaces the alarm)
                self.alert_pushed = False
                self.hass.async_create_task(self.hub.async_notify(self, title, t(self.hass, key, name=self.name)),
                                            eager_start=False)
            self._schedule_save(True)

    async def _push_alert(self, title: str, message: str) -> None:
        if await self.hub.async_notify(self, title, message):
            self.alert_pushed = True
            self._schedule_save(True)

    def _started(self, cycle: dict[str, Any]) -> None:
        cycle["id"] = uuid.uuid4().hex[:12]
        cycle["meter_start"] = self._meter()
        cycle["cost"] = 0.0 if self._price()[0] is not None else None
        # What a usual hour costs from now (the next 24 h known): "saved" compares the cycle with it.
        rows = [r for r in self.hub.price_info()[3] if (r[0] - dt_util.utcnow()).total_seconds() < 24 * 3600]
        cycle["ref_price"] = round(sum(r[2] for r in rows) / len(rows), 4) if len(rows) >= 6 else None
        self._last_wh = 0.0
        self._count_cost()
        self.live_program, self.live_score = None, 0.0
        self.findings = [f for f in self.findings if f.get("live") is None]
        self._update_quiet()
        self.hass.bus.async_fire(EVENT_STARTED, {"entry_id": self.entry.entry_id, "name": self.name, "kind": self.kind})
        if self.hub.settings.get(SET_NOTIFY_START):
            self.hass.async_create_task(self._notify_start(), eager_start=False)
        self._schedule_save(True)

    def _finished(self, cycle: dict[str, Any]) -> None:
        if cycle["end_reason"] in INTERRUPTED:
            self._interrupted(cycle)
            return
        self._count_cost()
        self._use_meter(cycle)
        if cycle.get("cost") is not None and cycle.get("ref_price") and cycle.get("wh"):
            # Started at a cheap time: what it cost against the same cycle at a usual price of the day.
            cycle["saved"] = round(cycle["wh"] / 1000 * cycle["ref_price"] - cycle["cost"], 2)
        cycle["clean"] = learning.is_clean(cycle, self.profile)
        cycle["at"] = dt_util.utc_from_timestamp(cycle["end"]).isoformat()
        if self.kind in ("washer", "washer_dryer"):
            cycle["temp"] = learning.wash_temp(cycle, self.profile.heat_w)
        self.care["runs"] = self.care.get("runs", 0) + 1
        self.care["hours"] = round(self.care.get("hours", 0.0) + cycle.get("duration", 0) / 3600, 2)
        self._check_care()
        if cycle.get("program") is None and cycle.get("native_program"):
            cycle["program"], cycle["score"], cycle["by"] = self.program_by_name(cycle["native_program"]), 1.0, "device"
        if cycle.get("program") is None:
            pid, score = learning.classify(cycle, self.learned())
            if pid is None and cycle["clean"]:
                pid = self._new_program()
            cycle["program"], cycle["score"] = pid, score
            cycle["by"] = "auto"
        if cycle.get("cost") is not None:
            cycle["cost"] = round(cycle["cost"], 2)
        cycle.pop("cost_wh", None)
        st = self.program_stats(cycle["program"])
        problem = learning.fault(cycle, st)
        self.cycles.append(cycle)
        self.cycles = self.cycles[-CYCLES_KEPT:]
        self._check_wear()
        if problem:
            self._finding(problem, cycle)
        self.live_program, self.finish_time, self.progress = None, None, None
        self.hass.bus.async_fire(EVENT_FINISHED, {
            "entry_id": self.entry.entry_id, "name": self.name, "kind": self.kind, "cycle_id": cycle.get("id"),
            "reason": cycle["end_reason"], "program": self.program_name(cycle["program"]), "duration": cycle["duration"],
            "energy_kwh": round(cycle["wh"] / 1000, 3), "cost": cycle.get("cost"), "temperature": cycle.get("temp"),
        })
        self.notified_done = None
        if cycle["end_reason"] != "door":
            # Not when the door was opened (someone is there).
            self.hass.async_create_task(self._notify_done(cycle), eager_start=False)
            self.hass.async_create_task(self._say_done(cycle), eager_start=False)
            if not cycle.get("reminded") and self.kind not in AUTO_EMPTY:  # one reminder per cycle; nothing to empty in a kettle
                self._remind_later()
        if self.kind in AUTO_EMPTY:
            self._auto_empty()
        self._schedule_save(True)

    def _interrupted(self, cycle: dict[str, Any]) -> None:
        """The reading was lost, or it ran past any programme: not "done" - kept, never learned from, told as what it is."""
        self._count_cost()
        cycle["clean"] = False
        cycle["at"] = dt_util.utc_from_timestamp(cycle["end"]).isoformat()
        if cycle.get("cost") is not None:
            cycle["cost"] = round(cycle["cost"], 2)
        cycle.pop("cost_wh", None)
        self.cycles.append(cycle)
        self.cycles = self.cycles[-CYCLES_KEPT:]
        self._finding("power_lost" if cycle["end_reason"] == "power_lost" else "too_long", cycle)
        self.live_program, self.finish_time, self.progress = None, None, None
        self.hass.bus.async_fire(EVENT_INTERRUPTED, {
            "entry_id": self.entry.entry_id, "name": self.name, "kind": self.kind, "cycle_id": cycle.get("id"),
            "reason": cycle["end_reason"], "duration": cycle["duration"]})
        self.notified_done = None
        self._schedule_save(True)

    @callback
    def _auto_empty(self) -> None:
        """A kettle or a charger isn't "emptied": done is told, and it is ready again a couple of minutes later."""
        async_call_later(self.hass, 120, lambda _now: self.async_emptied() if self.state == STATE_FINISHED else None)

    def _resumed(self, cycle: dict[str, Any]) -> None:
        # It wasn't done: take the cycle back from the history; the pause is in its gaps now.
        self.cycles = [c for c in self.cycles if c.get("id") != cycle.get("id")]
        if cycle.get("by") != "user":
            cycle["program"] = None
            cycle.pop("by", None)
        for key in ("clean", "at", "score"):
            cycle.pop(key, None)
        if self._remind_cancel:
            self._remind_cancel()
            self._remind_cancel = None
        self.remind_at = None
        if self.held is not None:
            self.held = None  # "done" waited for the morning and it wasn't done: nothing to take back
        elif self.notified_done and time.time() - self.notified_done < 3600:
            # Only to those told it was done; the same tag replaces that push.
            self.hass.async_create_task(self.hub.async_notify(
                self, t(self.hass, "resumed_title", icon=ICONS.get(self.kind, ""), name=self.name),
                t(self.hass, "resumed"), hold="resumed"), eager_start=False)
        if self.findings:
            # It went on after the reading was lost: that wasn't a fault in the end.
            self.findings = [f for f in self.findings if not (f.get("cycle") == cycle.get("id") and f["kind"] == "power_lost")]
        self.notified_done = None
        self._update_quiet()
        self._schedule_save(True)

    def _emptied(self, how: str | None = None) -> None:
        if self._remind_cancel:
            self._remind_cancel()
            self._remind_cancel = None
        self.remind_at = None
        self.notified_done = None
        self.held = None  # emptied: what waited for the morning doesn't matter any more
        self.hass.bus.async_fire(EVENT_EMPTIED, {"entry_id": self.entry.entry_id, "name": self.name})
        self.hub.speaker.morning.discard(self.entry.entry_id)
        if how in ("door", "button"):  # someone did it - not when it's assumed after hours
            self.hass.async_create_task(self.hub.speaker.async_say(
                self, "emptied", t(self.hass, "say_emptied", name=self.name)), eager_start=False)
        self.hass.async_create_task(self.hub.async_clear(self), eager_start=False)
        self._schedule_save(True)

    # ---------- while it runs ----------

    def _refresh(self) -> None:
        c = self.live
        now = time.time()
        self.power = self.detector.w
        if self.watcher:
            self.power, self.finish_time, self.progress, self.cheap = self.watcher.w, None, None, None
            async_dispatcher_send(self.hass, SIGNAL_UPDATE.format(self.entry.entry_id))
            self.hub.async_changed()
            return
        if c is not None and self.state in (STATE_RUNNING, STATE_FINISHING):
            self._count_cost()
            elapsed = now - c["start"]
            nat = native.read(self.native, self.hass.states.get, dt_util.utcnow()) if self.native else {}
            if nat.get("program"):
                c["native_program"] = nat["program"]  # learned under the machine's own name when it ends
            if c.get("program") and c.get("by") == "user":
                self.live_program, self.live_score = c["program"], 1.0
            elif c.get("native_program"):
                self.live_program, self.live_score = self.program_by_name(c["native_program"]), 1.0
            else:
                self.live_program, self.live_score = learning.match_live(c, elapsed, self.learned())
            self._update_quiet()
            st = self.program_stats(self.live_program)
            quiet_now = now - c["last_active"]
            if st:
                left = learning.remaining(c, elapsed, st)
                rng = learning.remaining_range(c, self.learned().get(self.live_program, []))
                if self.state == STATE_FINISHING:
                    left = min(left, max(0.0, self.detector.end_quiet_s - quiet_now))
                    rng = None
                self.finish_time = dt_util.utcnow() + timedelta(seconds=left)
                self.progress = round(min(99.0, 100 * elapsed / max(1.0, elapsed + left)), 1)
                # an honest range - only while the programme is a sure match and the runs before it agree on something
                self.finish_range = (dt_util.utcnow() + timedelta(seconds=min(left, rng[0])), dt_util.utcnow() + timedelta(seconds=max(left, rng[1]))) \
                    if rng and self.live_score >= learning.LIVE_SURE and left > 0 else None
            else:
                self.finish_time, self.progress, self.finish_range = None, None, None
            self.phase = ("longer" if st and st["count"] >= 3 and elapsed > st["max_duration"] * 1.1 else
                          "drying" if self.state == STATE_FINISHING and (self.detector.w or 0) > self.detector.off_w else
                          "paused" if self.state == STATE_RUNNING and quiet_now >= 90 else None)
            if nat.get("end"):
                # The machine's own time left: right from the first run, nothing to learn first.
                left = max(0.0, (nat["end"] - dt_util.utcnow()).total_seconds())
                self.finish_time, self.finish_range = nat["end"], None
                self.progress = round(min(99.0, 100 * elapsed / max(1.0, elapsed + left)), 1)
                self.live_score = max(self.live_score, learning.LIVE_SURE)
                if self.phase == "longer":
                    self.phase = None
            # How far it has come, for the door: opened near the end it is emptied, earlier it is a pause.
            self.detector.progress = self.progress / 100 if self.progress is not None and self.live_score >= learning.LIVE_SURE else None
            # the latest it should end: the programme's longest run so far (only for a sure match seen a few times)
            self.detector.expected_end = c["start"] + st["max_duration"] if st and st.get("count", 0) >= 2 \
                and st.get("max_duration") and self.live_score >= learning.LIVE_SURE else None
            self._say_live(c, elapsed)
            problem = learning.fault(c, st, elapsed)
            if problem and not any(f.get("live") == c.get("id") for f in self.findings):
                self._finding(problem, c, live=True)
        elif self.state == STATE_FINISHED:
            self.finish_time, self.progress, self.finish_range, self.phase = None, 100.0, None, None
        else:
            self.finish_time, self.progress, self.finish_range, self.phase = None, None, None, None
        if self.state != STATE_OFF:
            self.cheap, self._cheap_key = None, None
        async_dispatcher_send(self.hass, SIGNAL_UPDATE.format(self.entry.entry_id))
        self.hub.async_changed()

    def _update_quiet(self) -> None:
        st = self.program_stats(self.live_program)
        clean = [c for c in self.cycles if c.get("clean")]
        machine_gap = learning.typical_gap(clean) if len(clean) >= 3 else None
        quiet = learning.end_quiet(self.profile, st, machine_gap)
        c = self.live
        if st and c is not None and self.live_score >= learning.LIVE_SURE and st["count"] >= 2:
            elapsed = time.time() - c["start"]
            if c["wh"] < st["wh"] * 0.5 and elapsed < st["min_duration"] * 0.7:
                quiet = max(quiet, 1200.0)  # far from done by its energy: a long rest is a pause, not the end
        self.detector.end_quiet_s = quiet

    def _count_cost(self) -> None:
        c = self.detector.cycle
        if c is None or c.get("cost") is None:
            return
        price, _ = self._price()
        delta = c["wh"] - self._last_wh
        self._last_wh = c["wh"]
        if price is not None and delta > 0:
            c["cost"] += delta / 1000 * price

    def _price(self) -> tuple[float | None, str | None]:
        _key, price, currency, _rows = self.hub.price_info()
        return price, currency

    @property
    def currency(self) -> str | None:
        return self._price()[1]

    def _meter(self) -> float | None:
        entity_id = self.option(CONF_ENERGY)
        if not entity_id or (state := self.hass.states.get(entity_id)) is None:
            return None
        try:
            value = float(state.state)
        except ValueError:
            return None
        unit = str(state.attributes.get("unit_of_measurement") or "kWh")
        return value * (1000 if unit == "kWh" else 1000000 if unit == "MWh" else 1)

    def _use_meter(self, cycle: dict[str, Any]) -> None:
        """The energy meter is more exact than adding up power readings - use it when the two agree roughly."""
        start, end = cycle.pop("meter_start", None), self._meter()
        if start is None or end is None:
            return
        wh = end - start
        if cycle["wh"] > 0 and 0.5 * cycle["wh"] <= wh <= 2 * cycle["wh"]:
            scale = wh / cycle["wh"]
            cycle["curve"] = [round(x * scale, 2) for x in cycle["curve"]]
            if cycle.get("cost") is not None:
                cycle["cost"] *= scale
            cycle["wh"] = wh

    def _update_cheap(self) -> None:
        """Worked out on the tick, once per quarter hour (or when the prices or the last cycle change) - not on every
        power reading."""
        if self.state != STATE_OFF:
            return
        key = (self.hub.price_info()[0], self.cycles[-1].get("id") if self.cycles else None,
               self.hub.settings.get(SET_CHEAP), len(self.programs))
        if key != self._cheap_key:
            self._cheap_key = key
            self.cheap = self._cheapest()

    def _cheapest(self) -> dict[str, Any] | None:
        """For a machine that is off: when its usual programme would be cheapest to start."""
        _key, _price, _currency, rows = self.hub.price_info()
        if not self.cycles or not rows:
            return None
        pid = next((c.get("program") for c in reversed(self.cycles) if c.get("program")), None)
        ref = next((c for c in reversed(self.cycles) if c.get("program") == pid and c.get("clean")), None)
        if ref is None:
            return None
        found = prices.cheapest(ref["curve"], rows, finish_by=self._finish_by(), quiet=self._quiet_hours())
        if found is None or found["saving"] < float(self.hub.settings.get(SET_CHEAP) or 0):
            return None
        return {**found, "program": self.program_name(pid)}

    def _finish_by(self) -> datetime | None:
        """The next time it must be done by ("07:00": tomorrow morning if that has passed today)."""
        fb = self.plan.get("finish_by")
        if not fb:
            return None
        try:
            h, m = (int(x) for x in str(fb).split(":")[:2])
        except ValueError:
            return None
        now = dt_util.now()
        try:
            at = now.replace(hour=h, minute=m, second=0, microsecond=0)
        except ValueError:
            return None
        if at <= now:
            at += timedelta(days=1)
        return dt_util.as_utc(at)

    def _quiet_hours(self) -> tuple[int, int] | None:
        """The quiet hours as minutes of the day (22:00-07:30 -> 1320, 450)."""
        if not self.plan.get("quiet"):
            return None
        try:
            mins = []
            for key, default in (("quiet_from", "22:00"), ("quiet_to", "07:00")):
                h, m = (int(x) for x in str(self.hub.settings.get(key) or default).split(":")[:2])
                mins.append(h * 60 + m)
        except ValueError:
            return None
        return (mins[0], mins[1])

    async def async_set_plan(self, finish_by: str | None = None, quiet: bool | None = None) -> None:
        if finish_by is not None:
            self.plan["finish_by"] = finish_by or None
        if quiet is not None:
            self.plan["quiet"] = bool(quiet)
        self._cheap_key = None
        self._update_cheap()
        self._refresh()
        await self._save()

    # ---------- care ----------

    def care_list(self) -> list[dict[str, Any]]:
        washes = [c for c in self.cycles if c.get("temp") is not None][-30:]
        hot = sum(1 for c in washes if c["temp"] >= 60) / len(washes) if len(washes) >= 10 else None
        return learning.care_due(self.kind, int(self.care.get("runs", 0)), float(self.care.get("hours", 0.0)),
                                 {k: v for k, v in self.care.items() if isinstance(v, dict)}, hot)

    def _check_care(self) -> None:
        """Told once when a task falls due (and again only after it was done)."""
        for item in self.care_list():
            rec = self.care.setdefault(item["task"], {"at_count": 0, "at": None})
            if item["due"] and not rec.get("told"):
                rec["told"] = True
                self.hass.async_create_task(self.hub.async_notify(
                    self, t(self.hass, "care_title", icon="🧽", name=self.name),
                    t(self.hass, f"care_{item['task']}", name=self.name, n=item["since"])), eager_start=False)

    async def async_care_done(self, task: str) -> None:
        if any(task == x for x, _ in learning.CARE.get(self.kind, ())):
            count = self.care.get("hours" if task == "service" else "runs", 0)
            self.care[task] = {"at_count": count, "at": dt_util.utcnow().isoformat(), "told": False}
            self._refresh()
            await self._save()

    # ---------- programmes ----------

    def _new_program(self) -> str:
        number = max((p.get("number", 0) for p in self.programs.values()), default=0) + 1
        pid = uuid.uuid4().hex[:8]
        self.programs[pid] = {"name": None, "number": number}
        return pid

    def program_by_name(self, name: str) -> str:
        for pid, p in self.programs.items():
            if (p.get("name") or "").lower() == name.strip().lower():
                return pid
        pid = self._new_program()
        self.programs[pid]["name"] = name.strip()
        return pid

    async def async_add_program(self, name: str) -> None:
        if name.strip():
            self.program_by_name(name)
            self._refresh()
            await self._save()

    async def async_label(self, cycle_id: str, name: str | None = None, program: str | None = None) -> None:
        """The user says which programme a cycle was (also the running one): always learned from."""
        pid = program if program in self.programs else self.program_by_name(name) if name else None
        live = self.detector.cycle
        targets = [c for c in self.cycles if c.get("id") == cycle_id]
        if live is not None and live.get("id") == cycle_id:
            targets.append(live)
        for c in targets:
            c["program"], c["by"], c["score"] = pid, "user", 1.0
        self._drop_empty_programs()
        self._update_quiet()
        self._refresh()
        await self._save()

    async def async_rename(self, pid: str, name: str) -> None:
        if pid in self.programs and name.strip():
            other = next((o for o, p in self.programs.items() if o != pid and (p.get("name") or "").lower() == name.strip().lower()), None)
            if other:
                await self.async_merge(pid, other)
            else:
                self.programs[pid]["name"] = name.strip()
                self._refresh()
                await self._save()

    async def async_merge(self, pid: str, into: str) -> None:
        if pid not in self.programs or into not in self.programs or pid == into:
            return
        for c in self.cycles:
            if c.get("program") == pid:
                c["program"] = into
        self.programs.pop(pid)
        self._refresh()
        await self._save()

    async def async_forget_program(self, pid: str) -> None:
        for c in self.cycles:
            if c.get("program") == pid:
                c["program"], c["by"] = None, None
        self.programs.pop(pid, None)
        self._refresh()
        await self._save()

    async def async_delete_cycle(self, cycle_id: str) -> None:
        self.deleted += [c["start"] for c in self.cycles if c.get("id") == cycle_id]  # so history doesn't bring it back
        self.cycles = [c for c in self.cycles if c.get("id") != cycle_id]
        self._drop_empty_programs()
        self._refresh()
        await self._save()

    def _drop_empty_programs(self) -> None:
        used = {c.get("program") for c in self.cycles}
        live = self.detector.cycle
        if live is not None:
            used.add(live.get("program"))
        for pid in [p for p in self.programs if p not in used and not self.programs[p].get("name")]:
            self.programs.pop(pid)

    # ---------- wear and faults ----------

    def _check_wear(self) -> None:
        found = []
        for pid, cycles in self.learned().items():
            for w in learning.wear(cycles):
                found.append({**w, "program": pid, "at": dt_util.utcnow().isoformat()})
        self.findings = [f for f in self.findings if f["kind"] not in ("heat_slower", "longer")] + found
        self.hub.async_wear_issue(self, found)

    def _finding(self, kind: str, cycle: dict[str, Any], live: bool = False) -> None:
        minutes = round((time.time() - cycle["start"]) / 60)
        finding = {"kind": kind, "at": dt_util.utcnow().isoformat(), "cycle": cycle.get("id"), "minutes": minutes}
        if live:
            finding["live"] = cycle.get("id")
        self.findings = [f for f in self.findings if f.get("cycle") != cycle.get("id") or f["kind"] != kind][-19:]
        self.findings.append(finding)
        text = t(self.hass, f"fault_{kind}", name=self.name, minutes=minutes)
        self.hass.async_create_task(self.hub.async_notify(self, f"⚠️ {self.name}", text), eager_start=False)

    def dismiss(self, index: int) -> None:
        if 0 <= index < len(self.findings):
            self.findings.pop(index)
            self._refresh()
            self._schedule_save(True)

    # ---------- telling ----------

    def details(self, cycle: dict[str, Any], language: str | None = None) -> str:
        parts = [self.program_name(cycle.get("program"), language), duration(self.hass, cycle["duration"], language)]
        if (cost := money(cycle.get("cost"), self.currency)) is not None:
            parts.append(cost)
        return " · ".join(p for p in parts if p)

    async def _notify_done(self, cycle: dict[str, Any]) -> None:
        text = self.details(cycle)
        if self.kind == KIND_WASHER and any(m.kind == KIND_DRYER for m in self.hub.machines.values()):
            text += "\n" + t(self.hass, "move_to_dryer")
        key = f"done_title_{self.kind}" if f"done_title_{self.kind}" in TEXT["en"] else "done_title"
        if await self.hub.async_notify(
            self, t(self.hass, key, icon=ICONS.get(self.kind, ""), name=self.name), text,
            emptied=self.kind not in AUTO_EMPTY, hold="done", still=self.kind not in AUTO_EMPTY
        ):
            self.notified_done = time.time()

    @callback
    def hold_push(self, kind: str, title: str, message: str, emptied: bool) -> None:
        """A push in the quiet hours: kept (over a restart too) until they end - only the latest for this machine."""
        cycle = self.detector.cycle
        self.held = {"kind": kind, "title": title, "message": message, "emptied": emptied,
                     "cycle": cycle.get("id") if cycle else None}
        self._schedule_save(True)

    async def async_send_held(self) -> None:
        """The quiet hours are over: send what waited, if it still matters (not emptied, the same cycle)."""
        held, self.held = self.held, None
        if held is None:
            return
        cycle = self.detector.cycle
        same = cycle is not None and cycle.get("id") == held.get("cycle")
        if self.watcher:  # a hot tub that got warm in the night: still warm?
            matters = held["kind"] == "done" and self.state == STATE_FINISHED
        elif held["kind"] in ("done", "remind"):
            matters = same and self.state == STATE_FINISHED
        else:  # "start", "resumed": only while it still runs
            matters = same and self.state in (STATE_RUNNING, STATE_FINISHING)
        message = held["message"]
        if matters and held["kind"] == "remind" and self.detector.finished_at:
            message = t(self.hass, "remind", minutes=round((time.time() - self.detector.finished_at) / 60))
        if matters and await self.hub.async_notify(self, held["title"], message, emptied=held["emptied"]):
            if held["kind"] in ("done", "remind"):
                self.notified_done = time.time()
        self._schedule_save(True)

    async def _say_done(self, cycle: dict[str, Any]) -> None:
        sp = self.hub.speaker
        program = self.program_name(cycle.get("program")) if cycle.get("by") in ("user", "history") or \
            (cycle.get("program") and self.programs.get(cycle["program"], {}).get("name")) else None
        parts = []
        if sp.wants("done"):
            parts.append(t(self.hass, "say_done_program", name=self.name, program=program) if program
                         else t(self.hass, "say_done", name=self.name))
            if (cost := spoken_money(self.hass, cycle.get("cost"), self.currency)) is not None:
                parts.append(t(self.hass, "say_cost", cost=cost))
        if self.kind == KIND_WASHER and sp.wants("dryer") and any(m.kind == KIND_DRYER for m in self.hub.machines.values()):
            if not parts:
                parts.append(t(self.hass, "say_done", name=self.name))
            parts.append(t(self.hass, "say_dryer"))
        if parts:
            await sp.async_say(self, "dryer" if not sp.wants("done") else "done", " ".join(parts))

    def _say_live(self, c: dict[str, Any], elapsed: float) -> None:
        """While it runs: "started, done at about 22:15" once, and "done in 10 minutes" once."""
        sp = self.hub.speaker
        if not c.get("said_start") and (self.finish_time is not None or elapsed >= 900):
            c["said_start"] = True
            if sp.wants("started"):
                text = t(self.hass, "say_started_time", name=self.name,
                         time=dt_util.as_local(self.finish_time).strftime("%H:%M")) if self.finish_time \
                    else t(self.hass, "say_started", name=self.name)
                self.hass.async_create_task(sp.async_say(self, "started", text), eager_start=False)
        if self.finish_time is not None and not c.get("said_soon") and self.live_score >= learning.LIVE_SURE:
            left = (self.finish_time - dt_util.utcnow()).total_seconds() / 60
            if 3 <= left <= 10:
                c["said_soon"] = True
                self.hass.async_create_task(sp.async_say(
                    self, "soon", t(self.hass, "say_soon", name=self.name, minutes=round(left))), eager_start=False)

    async def _notify_start(self) -> None:
        await self.hub.async_notify(self, t(self.hass, "start_title", icon=ICONS.get(self.kind, ""), name=self.name),
                                    self.program_name(self.live_program) or "", hold="start")

    def _remind_later(self, delay: float | None = None) -> None:
        minutes = int(self.hub.settings.get(SET_REMIND) or 0)
        if self._remind_cancel:
            self._remind_cancel()
            self._remind_cancel = None
        if minutes <= 0:
            self.remind_at = None
            return
        delay = minutes * 60 if delay is None else delay
        self.remind_at = time.time() + delay

        @callback
        def remind(_now: datetime) -> None:
            self._remind_cancel = None
            self.remind_at = None
            c = self.detector.cycle
            # Once per cycle, and not when the door was opened (someone has seen it).
            if self.state == STATE_FINISHED and c is not None and not c.get("reminded") and not self.detector.door_opened \
                    and self.hub.nobody_home() and time.time() - (self.detector.finished_at or 0) < FINISHED_KEEP_S:
                # Nobody is home to empty it: the reminder waits for the first one back (looked at every 10 minutes).
                self._remind_later(600)
                return
            if self.state == STATE_FINISHED and c is not None and not c.get("reminded") and not self.detector.door_opened:
                c["reminded"] = True
                waited = max(minutes, round((time.time() - (self.detector.finished_at or time.time())) / 60))
                self.hass.async_create_task(self.hub.async_notify(
                    self, t(self.hass, "remind_title", icon=ICONS.get(self.kind, ""), name=self.name),
                    t(self.hass, "remind", minutes=waited), emptied=True, hold="remind"), eager_start=False)
                self.hass.async_create_task(self.hub.speaker.async_say(self, "remind", t(
                    self.hass, "say_remind", name=self.name, waited=spoken_wait(self.hass, waited))), eager_start=False)

        self._remind_cancel = async_call_later(self.hass, delay, remind)

    # ---------- for the panel and the card ----------

    def typical(self) -> dict[str, Any] | None:
        """What a usual run takes: the programme run most often of the last 20 clean cycles - its median minutes and kWh.
        Energy Pilot reads it (the status sensor's attributes) to start the machine at the cheapest time."""
        from statistics import median

        done = [c for c in self.cycles if c.get("end") and c.get("wh") and c.get("clean", True)][-20:]
        if len(done) < 3:
            return None
        progs = [c.get("program") for c in done if c.get("program")]
        prog = max(set(progs), key=progs.count) if progs else None
        runs = [c for c in done if c.get("program") == prog] if prog and progs.count(prog) >= 3 else done
        return {"program": self.program_name(prog) if prog else None, "n": len(runs),
                "minutes": round(median((c["end"] - c["start"]) / 60 for c in runs)),
                "kwh": round(median(c["wh"] / 1000 for c in runs), 2)}

    def snapshot(self, full: bool = False, language: str | None = None) -> dict[str, Any]:
        c = self.live
        last = self.cycles[-1] if self.cycles else None
        out: dict[str, Any] = {
            "entry_id": self.entry.entry_id, "name": self.name, "kind": self.kind, "state": self.state,
            "power": self.power, "program": self.program_name(self.live_program, language),
            "program_id": self.live_program, "score": self.live_score,
            "finish_time": self.finish_time.isoformat() if self.finish_time else None, "progress": self.progress,
            "started": dt_util.utc_from_timestamp(c["start"]).isoformat() if c else None,
            "live_id": c.get("id") if c else None, "live_wh": round(c["wh"]) if c else None,
            "live_cost": round(c["cost"], 2) if c and c.get("cost") is not None else None,
            "currency": self.currency, "cheap": self.cheap,
            "finished_at": dt_util.utc_from_timestamp(self.detector.finished_at).isoformat()
            if self.detector.finished_at else None,
            "last": self._cycle_out(last, language) if last else None,
            "findings": [
                {**f, "text": t(self.hass, f"wear_{f['kind']}" if f["kind"] in ("heat_slower", "longer") else f"fault_{f['kind']}",
                                language, name=self.name, minutes=f.get("minutes", 0), percent=f.get("percent", 0))}
                for f in self.findings
            ],
            "devices": {k: self.option(k) for k in (CONF_POWER, CONF_ENERGY, CONF_DOOR, CONF_SWITCH, CONF_SPEAKER)},
            "finish_range": [x.isoformat() for x in self.finish_range] if self.finish_range else None,
            "phase": self.phase, "tentative": bool(self.live_program) and self.live_score < 0.75,
            "care": [x for x in self.care_list() if x["due"] or full], "plan": self.plan,
            "ready_at": self.watcher.ready_at if self.watcher else None,
            "watched": bool(self.watcher), "alert": self.watcher.alert if self.watcher else None,
            "native": bool(self.native), "native_device": self.option(CONF_NATIVE) or "",
            "finish_after_drying": self.option(CONF_FINISH_DRY) or "",
            "finish_after_drying_all": bool(self.hub.settings.get(SET_FINISH_AFTER_DRY)),
        }
        month = dt_util.now().replace(day=1, hour=0, minute=0, second=0, microsecond=0).timestamp()
        today = dt_util.start_of_local_day().timestamp()
        this_month = [x for x in self.cycles if x.get("end") and x["end"] >= month]
        costs = [x["cost"] for x in this_month if x.get("cost") is not None]
        saved = [x["saved"] for x in this_month if x.get("saved") is not None]
        out["month"] = {"count": len(this_month), "kwh": round(sum(x["wh"] for x in this_month) / 1000, 1),
                        "cost": round(sum(costs), 2) if costs else None, "saved": round(sum(saved), 2) if saved else None}
        # For the timeline on the front page: today's cycles (start and end, as timestamps).
        out["today"] = [[round(x["start"]), round(x["end"])] for x in self.cycles if x.get("end") and x["end"] >= today]
        out["spark"] = _thin(c["curve"][-90:], 45) if c and self.state in (STATE_RUNNING, STATE_FINISHING) else None
        if full:
            out["history"] = [self._cycle_out(x, language) for x in reversed(self.cycles[-60:])]
            out["programs"] = [
                {"id": pid, "name": self.program_name(pid, language), "named": bool(p.get("name")),
                 "stats": learning.stats(cycles), "count": sum(1 for x in self.cycles if x.get("program") == pid)}
                for pid, p in self.programs.items() for cycles in [self.learned().get(pid, [])]
            ]
            out["live_curve"] = [round(x, 2) for x in c["curve"]] if c else None
            out["end_quiet"] = round(self.detector.end_quiet_s)
            out["stats"] = self._stats()
            out["native_options"] = self.native_options() if not self.watcher else []
            out["native_found"] = self.native_device
        return out

    def _stats(self) -> dict[str, Any]:
        """Runs a week (the last 8 weeks) and kWh and cost a month (the last 6), for the panel's little bars."""
        now = dt_util.now()
        week0 = (now - timedelta(days=now.weekday())).replace(hour=0, minute=0, second=0, microsecond=0)
        weeks = []
        for i in range(7, -1, -1):
            a = (week0 - timedelta(weeks=i)).timestamp()
            b = a + 7 * 86400
            weeks.append(sum(1 for c in self.cycles if c.get("end") and a <= c["end"] < b))
        months = []
        first = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        for i in range(5, -1, -1):
            y, m = first.year, first.month - i
            while m <= 0:
                y, m = y - 1, m + 12
            a = first.replace(year=y, month=m)
            b = a.replace(year=y + (m == 12), month=1 if m == 12 else m + 1)
            runs = [c for c in self.cycles if c.get("end") and a.timestamp() <= c["end"] < b.timestamp()]
            costs = [c["cost"] for c in runs if c.get("cost") is not None]
            months.append({"month": f"{y}-{m:02d}", "n": len(runs), "kwh": round(sum(c["wh"] for c in runs) / 1000, 1),
                           "cost": round(sum(costs), 2) if costs else None})
        temps = [c["temp"] for c in self.cycles[-60:] if c.get("temp") is not None]
        return {"weeks": weeks, "months": months,
                "temps": {str(x): temps.count(x) for x in sorted(set(temps))} if temps else None}

    def _cycle_out(self, c: dict[str, Any], language: str | None = None) -> dict[str, Any]:
        return {
            "id": c.get("id"), "at": c.get("at"), "start": dt_util.utc_from_timestamp(c["start"]).isoformat(),
            "duration": c.get("duration"), "kwh": round(c["wh"] / 1000, 2), "cost": c.get("cost"), "saved": c.get("saved"),
            "program": self.program_name(c.get("program"), language), "program_id": c.get("program"),
            "by": c.get("by"), "clean": c.get("clean"), "reason": c.get("end_reason"), "resumed": c.get("resumed", 0),
            "curve": _thin(c.get("curve") or []), "temp": c.get("temp"),
        }


def _thin(curve: list[float], points: int = 60) -> list[float]:
    """A small curve for drawing: average W in each of up to 60 slices."""
    if len(curve) <= points:
        return [round(x * 60, 1) for x in curve]
    size = len(curve) / points
    return [round(sum(curve[int(i * size):int((i + 1) * size)]) / max(1, int((i + 1) * size) - int(i * size)) * 60, 1)
            for i in range(points)]


def _watts(state: str, attributes: Any) -> float | None:
    if state in (STATE_UNAVAILABLE, STATE_UNKNOWN):
        return None
    try:
        value = float(state)
    except ValueError:
        return None
    unit = str(attributes.get("unit_of_measurement") or "W")
    return value * 1000 if unit == "kW" else value
