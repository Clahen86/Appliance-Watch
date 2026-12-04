"""Machines that run all the time - a freezer or fridge, a dehumidifier: watched for trouble instead of cycles.

- Freezer / fridge: the compressor starts and stops all day. Trouble is when it hasn't run for hours (it has stopped -
  the food thaws) or hasn't stopped for far longer than it ever does (the door is open, or it is failing), or the
  reading is gone. What is normal is learned per machine: the level it runs at (an inverter compressor runs at 15 W,
  an old one at 100 W), and its longest normal run and rest. One that runs all the time by design is never "nonstop".
- Dehumidifier: trouble is when it ran and then went completely quiet - most often the tank is full. Many stop at
  their target humidity and start again by themselves: those rests are learned (how long, at what level), and only a
  rest unlike them is a full tank.

- Freezer / fridge also: runs much more than its own normal over the last days (a door seal, ice, a dusty coil).
- Pump (drain, well, circulation): starts far more often than it normally does in an hour (a leak, a float stuck),
  runs far longer than ever without stopping, or - one that always runs (learned after a day) - stops.
- Aquarium or pond pump: must always run - told within minutes when it stops.
- Hot tub: told when it is warm - the heater has run a long while and then rests (its thermostat is satisfied).

One alert per trouble; it clears by itself when the machine works normally again. Pure: no Home Assistant here.
Times are seconds (a timestamp), power is watts.
"""

from __future__ import annotations

from typing import Any

from datetime import datetime

from .const import KIND_AQUARIUM, KIND_DEHUMIDIFIER, KIND_FREEZER, KIND_PUMP, KIND_SPA, STATE_ALERT, STATE_FINISHED, STATE_OFF, STATE_RUNNING

FREEZER_SILENT_S = 4 * 3600  # no compressor run for this long (at least): stopped
FREEZER_NONSTOP_S = 3 * 3600  # running without a break at least this long: the door is open, or it is failing
FREEZER_RUNS = 3  # normal runs seen before "nonstop" can be told
LOST_S = 45 * 60  # the reading gone this long
DEHUM_RAN_S = 20 * 60  # it must have run this long before a stop means anything
DEHUM_QUIET_S = 15 * 60  # then fully quiet this long: the tank is probably full
DEHUM_LEARN_QUIET_S = 45 * 60  # ... while its normal rests aren't known yet
DEHUM_RESTS = 4  # rests that ended by themselves within a day: it rests at its target (a full tank isn't that often)
DEHUM_OFF_W = 3.0  # below this it is off (a dehumidifier at its target still runs the fan)
MORE_SHARE = 1.4  # a freezer running 40 % more than its own normal days (and half an hour a day at least)
PUMP_OFTEN_MIN = 6  # starts in an hour before "often" can be told at all
STOPPED_ALWAYS_S = {KIND_AQUARIUM: 10 * 60, KIND_PUMP: 30 * 60}  # a pump that always runs, off this long: stopped
ALWAYS_AFTER_S = 24 * 3600  # running this long without a break: it is one that always runs
SPA_HEAT_S = 30 * 60  # the heater ran this long, then rested: the water is warm
SPA_READY_SHOWN_S = 3 * 3600
KEYS = ("on", "on_since", "off_since", "started", "alert", "alert_since", "idle_w", "run_w", "runs", "max_on", "max_off",
        "rests", "days", "starts", "always", "ready_at")


class Watcher:
    def __init__(self, kind: str, active_w: float) -> None:
        self.kind, self.active_w = kind, active_w
        self.on = False
        self.on_since: float | None = None
        self.off_since: float | None = None
        self.started: float | None = None  # the first reading - "silent for hours" counts from here at most
        self.unavailable_since: float | None = None
        self.alert: str | None = None  # "stopped", "nonstop", "lost", "tank"
        self.alert_since: float | None = None
        self.w: float | None = None
        # Learned: the lowest level (only electronics), the level it runs at, its normal runs and rests.
        self.idle_w: float | None = None
        self.run_w: float | None = None
        self.runs = 0
        self.max_on = 0.0
        self.max_off = 0.0
        self.rests: list[list[float]] = []  # dehumidifier: [ended, seconds, mean W] of rests that ended by themselves
        self.days: dict[str, float] = {}  # seconds it ran each day (the last 21) - a freezer's normal, a pump's too
        self.starts: list[float] = []  # when each run began (the last two weeks) - how often a pump starts
        self.always = kind == KIND_AQUARIUM  # runs all the time by design (an aquarium pump always; a pump learned)
        self.ready_at: float | None = None  # hot tub: when the water was last warm
        self.t: float | None = None
        self._rest_sum = 0.0
        self._rest_n = 0

    @property
    def state(self) -> str:
        if self.alert:
            return STATE_ALERT
        if self.kind == KIND_SPA and not self.on and self.ready_at and self.t and self.t - self.ready_at < SPA_READY_SHOWN_S:
            return STATE_FINISHED  # warm and ready
        return STATE_RUNNING if self.on else STATE_OFF

    @property
    def threshold(self) -> float:
        """Above this it runs. A freezer: a little over its lowest level, so a low inverter compressor counts too.
        A hot tub: its heater (the circulation pump runs all the time below it)."""
        if self.kind == KIND_SPA:
            return 700.0  # a heater is 1-3 kW; the circulation pump and lights stay well under
        if self.kind == KIND_DEHUMIDIFIER or self.idle_w is None:
            return self.active_w
        return min(self.active_w, max(5.0, self.idle_w * 2 + 2))

    def sample(self, t: float, w: float | None) -> list[tuple[str, Any]]:
        self.started = self.started or t
        self.w = w
        self.t = t
        if w is None:
            self.unavailable_since = self.unavailable_since or t
            return self.tick(t)
        self.unavailable_since = None
        if w >= 0:
            self.idle_w = w if self.idle_w is None else min(self.idle_w, w)
        was_on = self.on
        self.on = w >= self.threshold
        if self.on:
            self.run_w = w if self.run_w is None else self.run_w * 0.98 + w * 0.02
        events: list[tuple[str, Any]] = []
        if self.on and not was_on:
            self._rest_ended(t)
            self.on_since, self.off_since = t, None
            self.starts = [x for x in self.starts if t - x < 14 * 86400][-3000:] + [t]
        elif not self.on and was_on:
            ran = t - self.on_since if self.on_since is not None else 0.0
            self._run_ended(t)
            self.off_since = t
            if self.kind == KIND_SPA and ran >= SPA_HEAT_S:
                self.ready_at = t
                events.append(("ready", "warm"))
        elif not self.on and self.off_since is None:
            self.off_since = t
        if not self.on:
            self._rest_sum += w
            self._rest_n += 1
        return events + self.tick(t)

    def _run_ended(self, t: float) -> None:
        self._rest_sum, self._rest_n = 0.0, 0
        if self.on_since is None:
            return
        day = datetime.fromtimestamp(t).date().isoformat()
        self.days[day] = round(self.days.get(day, 0.0) + (t - self.on_since))
        for old in sorted(self.days)[:-21]:
            self.days.pop(old, None)
        if self.alert:
            return
        run = t - self.on_since
        if run < self._nonstop_after():  # a normal run (a nonstop one isn't learned as normal)
            self.runs += 1
            self.max_on = max(self.max_on, run)

    def _rest_ended(self, t: float) -> None:
        if self.off_since is None:
            return
        rest = t - self.off_since
        if self.kind == KIND_DEHUMIDIFIER:
            # Also one that got a "tank" alert: if it happens several times a day, it is how it rests at its target.
            if self._rest_n and rest >= 60:
                self.rests = (self.rests + [[round(t), round(rest), round(self._rest_sum / self._rest_n, 2)]])[-30:]
        elif rest < self._silent_after() and not self.alert:
            self.max_off = max(self.max_off, rest)

    def _nonstop_after(self) -> float:
        return max(FREEZER_NONSTOP_S, 1.5 * self.max_on)

    def _silent_after(self) -> float:
        return max(FREEZER_SILENT_S, 2 * self.max_off)

    def tick(self, t: float) -> list[tuple[str, Any]]:
        self.t = t
        if self.on and self.on_since is not None and t - self.on_since >= ALWAYS_AFTER_S and self.kind == KIND_PUMP \
                and self.runs < 3 and not self.alert:
            self.always = True  # it has hardly ever stopped: one that runs all the time (a pump that cycles never is)
        trouble = self._trouble(t)
        if trouble and trouble != self.alert:
            self.alert, self.alert_since = trouble, t
            return [("alert", trouble)]
        if not trouble and self.alert:
            gone, self.alert, self.alert_since = self.alert, None, None
            return [("ok", gone)]
        return []

    def _trouble(self, t: float) -> str | None:
        if self.unavailable_since is not None and t - self.unavailable_since >= LOST_S:
            return "lost"
        if self.unavailable_since is not None:
            return self.alert  # a short gap changes nothing
        if self.kind == KIND_DEHUMIDIFIER:
            ran = self.on_since is not None and self.off_since is not None and self.off_since - self.on_since >= DEHUM_RAN_S
            quiet = not self.on and self.off_since is not None and (self.w or 0) < DEHUM_OFF_W
            if ran and quiet and t - self.off_since >= self._tank_after(t):
                return "tank"
            return self.alert if self.alert == "tank" and not self.on else None
        if self.kind == KIND_SPA:
            return None  # the heater resting for days is normal (it keeps the water warm by itself)
        if self.kind in (KIND_PUMP, KIND_AQUARIUM):
            return self._pump_trouble(t)
        # freezer / fridge
        if self.on and self.on_since is not None and self.runs >= FREEZER_RUNS and t - self.on_since >= self._nonstop_after():
            return "nonstop"
        silent_from = self.off_since if self.off_since is not None else self.started
        if not self.on and silent_from is not None and t - silent_from >= self._silent_after():
            return "stopped"  # (before "more": a freezer that stopped is the worse news)
        if self.kind == KIND_FREEZER and self._runs_more(t):
            return "more"
        return None

    def _runs_more(self, t: float) -> bool:
        """The last three whole days ran far more than the days before them (a week of them at least)."""
        today = datetime.fromtimestamp(t).date().isoformat()
        days = [(d, s) for d, s in sorted(self.days.items()) if d != today]
        if len(days) < 10:
            return False
        recent = sum(s for _d, s in days[-3:]) / 3
        before = [s for _d, s in days[:-3]][-14:]
        base = sum(before) / len(before)
        return base > 0 and recent > base * MORE_SHARE and recent - base > 1800

    def _pump_trouble(self, t: float) -> str | None:
        if self.always:
            if not self.on and self.off_since is not None and t - self.off_since >= STOPPED_ALWAYS_S.get(self.kind, 1800):
                return "stopped"
            return None
        if self.kind == KIND_AQUARIUM:
            return None
        # how often it starts in an hour, against its own usual hours (once it has a few days of them)
        if self.starts and t - self.starts[0] >= 3 * 86400:
            last_hour = sum(1 for x in self.starts if t - x < 3600)
            hours: dict[int, int] = {}
            for x in self.starts:
                if t - x >= 3600:
                    hours[int(x // 3600)] = hours.get(int(x // 3600), 0) + 1
            busy = sorted(hours.values())
            usual = busy[int(len(busy) * 0.9)] if busy else 0
            if last_hour >= max(PUMP_OFTEN_MIN, 3 * usual):
                return "often"
        if self.on and self.on_since is not None and self.runs >= 5 and t - self.on_since >= max(3600, 3 * self.max_on):
            return "nonstop"
        return None

    def _tank_after(self, t: float) -> float:
        """How long fully quiet means a full tank: soon when it isn't like its normal rests, else much longer."""
        recent = [r for r in self.rests if t - r[0] <= 24 * 3600]
        if len(recent) < DEHUM_RESTS:
            return DEHUM_LEARN_QUIET_S
        lengths = sorted(r[1] for r in recent)
        levels = sorted(r[2] for r in recent)
        usual_s = lengths[int(len(lengths) * 0.75)]  # a full tank now and then doesn't count as normal
        usual_w = levels[len(levels) // 2]
        level = self._rest_sum / self._rest_n if self._rest_n else (self.w or 0.0)
        if abs(level - usual_w) > max(0.8, 0.5 * usual_w):
            return DEHUM_QUIET_S  # quiet at another level than when it rests at its target
        return max(DEHUM_QUIET_S, 2 * usual_s)

    def dump(self) -> dict[str, Any]:
        return {k: getattr(self, k) for k in KEYS}

    def load(self, data: dict[str, Any] | None, now: float | None = None) -> None:
        for k, v in (data or {}).items():
            if k in KEYS:
                setattr(self, k, v)
        if now is not None:
            # Home Assistant was off: how long it ran or rested meanwhile is unknown - count from now, not from then.
            self.started = now
            if self.on_since is not None and self.on:
                self.on_since = now
            if self.off_since is not None and not self.on:
                self.off_since = now
