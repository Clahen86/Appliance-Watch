"""When a machine starts and when it is done - from what it does, never from a clock.

A machine is done when the work is over (no heating, no pump, no motor) and it has only been resting at a low level
for a while: a dishwasher drying at 5-15 W is done, so is one in standby at 0.3 W. How long "a while" is comes from
the programme: the longest rest seen inside that programme before it went on (learned), so a programme with long
pauses isn't called done in a pause, and a short one is called done right away.

If it starts again soon after "done" (and nobody opened the door), it wasn't done: the cycle goes on, and the pause
is learned so it doesn't happen again. A short burst after the end (a drain pump, a dryer turning the clothes) is
the machine finishing off, not a new programme.

Pure: no Home Assistant here. Times are seconds (a timestamp), power is watts.
"""

from __future__ import annotations

from typing import Any

OVERDUE_S = 300  # past the recognised programme's end and resting low this long: done

from .const import (
    FINISHED_KEEP_S,
    MAX_CYCLE_S,
    POWER_LOST_S,
    RESUME_WINDOW_S,
    STATE_FINISHED,
    STATE_FINISHING,
    STATE_OFF,
    STATE_RUNNING,
    Profile,
)

GAP_MIN_S = 90  # a rest shorter than this is just the machine switching between steps
START_WH = 2.0  # this much work confirms a start (a drain pump on its own is less)
START_QUIET_S = 300  # a start that goes quiet this long before it is confirmed was nothing
FINISHING_AFTER_S = 60


def new_cycle(t: float) -> dict[str, Any]:
    return {
        "start": t, "end": None, "last_active": t, "wh": 0.0, "heat_s": 0.0, "active_s": 0.0, "phases": 0,
        "peak": 0.0, "gaps": [], "curve": [], "end_reason": None, "resumed": 0, "lost_s": 0.0,
    }


class Detector:
    def __init__(self, profile: Profile, standby: float | None = None) -> None:
        self.profile = profile
        self.state = STATE_OFF
        self.cycle: dict[str, Any] | None = None
        self.confirmed = False
        self.t: float | None = None  # time of the last reading
        self.w: float | None = None  # last reading (None = unavailable)
        self.standby = standby
        # Set from outside: the quiet that means "done" for the programme it is running.
        self.end_quiet_s = profile.end_quiet_s
        self.finish_after_drying = False
        self.finished_at: float | None = None
        self.door_opened = False
        self.after_bursts = 0
        self._burst: dict[str, float] | None = None
        self._unavailable_since: float | None = None
        self._back_at: float | None = None  # when the reading came back after it was gone
        self._door_at: float | None = None  # the door opened in a rest that might still be a pause
        # Set from outside: how far the programme it is running has come (0-1), when it is known.
        self.progress: float | None = None
        # Set from outside: when the recognised programme should be over at the latest (its longest run) - None when not
        # known. 5 minutes past it and resting low, it is done (#1: 1 W after the end kept it "running")
        self.expected_end: float | None = None
        self._low_since: float | None = None
        # Just emptied while still drying at a few watts: that isn't a new (quiet) programme.
        self._low_blocked = False

    # ---------- inputs ----------

    def sample(self, t: float, w: float | None) -> list[tuple[str, Any]]:
        events = self._advance(t)
        if w is None:
            if self._unavailable_since is None:
                self._unavailable_since = t
            self.w = None
            return events + self._check(t)
        if self._unavailable_since is not None:
            # The reading is back: the time without one was no rest (Home Assistant restarting, Wi-Fi gone).
            self._back_at = t
            if self.cycle is not None and self.state in (STATE_RUNNING, STATE_FINISHING):
                self.cycle["last_active"] = max(self.cycle["last_active"], t)
        self._unavailable_since = None
        if self.state == STATE_OFF and self.cycle is None and w < self.low_w:
            self.standby = w if self.standby is None else self.standby * 0.95 + w * 0.05
        if w <= self.off_w:
            self._low_blocked = False
        self._low_since = (self._low_since or t) if w < self.low_w else None
        if w >= self._threshold():
            events += self._active(t, w)
        self.w = w
        return events + self._check(t)

    def tick(self, t: float) -> list[tuple[str, Any]]:
        return self._advance(t) + self._check(t)

    def door(self, t: float, opened: bool) -> list[tuple[str, Any]]:
        events = self._advance(t)
        if not opened:
            return events
        if self.state == STATE_FINISHED:
            self.door_opened = True
            return events + self._emptied("door")
        if self.state in (STATE_RUNNING, STATE_FINISHING) and self._may_finish(t, door=True):
            events += self._finish(t, "door")
            self.door_opened = True
            return events + self._emptied("door")
        if self.state in (STATE_RUNNING, STATE_FINISHING) and self.w is not None and self.w < self._act():
            # Opened in a rest that may be a pause: if nothing happens after it before the end, it was emptied.
            self._door_at = t
        return events  # opened in the middle of a programme (a forgotten cup): it goes on

    def switched_off(self, t: float) -> list[tuple[str, Any]]:
        events = self._advance(t)
        if self.state in (STATE_RUNNING, STATE_FINISHING):
            events += self._finish(t, "switch")
        elif not self.confirmed:
            self.cycle = None
        return events

    def emptied(self, t: float) -> list[tuple[str, Any]]:
        events = self._advance(t)
        if self.state == STATE_FINISHED:
            return events + self._emptied("button")
        return events

    def still_running(self, t: float) -> list[tuple[str, Any]]:
        """Someone says it isn't done (one tap): the run goes on as if it never ended - and the rest is learned as a pause."""
        events = self._advance(t)
        if self.state == STATE_FINISHED and self.cycle is not None and t - (self.finished_at or t) <= 3 * 3600:
            self._burst = {"t": t, "wh": 0.0, "last": t, "heat": 0.0}
            events += self._resume(t)
        return events

    def device_done(self, t: float) -> list[tuple[str, Any]]:
        """The machine itself says it is done (its own integration): done now, and a clean end to learn from."""
        events = self._advance(t)
        if self.state in (STATE_RUNNING, STATE_FINISHING) and self.confirmed:
            events += self._finish(t, "device")
        return events

    def force_finish(self, t: float) -> list[tuple[str, Any]]:
        events = self._advance(t)
        if self.state in (STATE_RUNNING, STATE_FINISHING):
            events += self._finish(t, "forced")
        return events

    # ---------- levels ----------

    @property
    def low_w(self) -> float:
        """A quiet programme (a cold rinse at 9-15 W) is above this - over standby and a lit display (2-4 W),
        under a pump or motor."""
        return max(7.0, self.off_w * 3)

    def _act(self) -> float:
        """Above this the running cycle is doing something: low for a quiet programme, until it shows more. A charger:
        a small share of its own peak - below that it is only keeping a full battery topped up."""
        c = self.cycle
        base = c.get("act_w", self.profile.active_w) if c else self.profile.active_w
        if c and self.profile.rel_end and self.confirmed:
            return max(base, c.get("peak", 0.0) * self.profile.rel_end)
        return base

    def _fin_act(self) -> float:
        """After "done": what counts as it doing something again. A charger: the same share of its peak as its end -
        not its tiny base level, or the trickle that made it done would start it again."""
        p, c = self.profile, self.cycle
        if p.rel_end and c:
            return max(p.active_w, c.get("peak", 0.0) * p.rel_end)
        return p.active_w

    def _threshold(self) -> float:
        if self.state == STATE_FINISHED:
            return self._fin_act()
        if self.cycle is None:
            return self.profile.active_w if self._low_blocked else self.low_w
        return self._act()

    def _low(self) -> bool:
        return self._act() < self.profile.active_w

    # ---------- what happens over time ----------

    def _advance(self, t: float) -> list[tuple[str, Any]]:
        """The last reading held until now: count its energy, heat and activity."""
        if self.t is None or t <= self.t:
            self.t = t if self.t is None else max(self.t, t)
            return []
        t0, w = self.t, self.w
        self.t = t
        c = self.cycle
        if c is None:
            return []
        dt = t - t0
        if w is None:
            c["lost_s"] += dt
            return []
        p = self.profile
        active = w >= (self._fin_act() if self.state == STATE_FINISHED else self._act())
        if self.state == STATE_FINISHED:
            if self._burst is not None and active:
                self._burst["wh"] += w * dt / 3600
                self._burst["last"] = t
            return []
        c["wh"] += w * dt / 3600
        _spread(c["curve"], t0 - c["start"], t - c["start"], w)
        if active:
            c["active_s"] += dt
            c["last_active"] = t
        if w >= p.heat_w:
            c["heat_s"] += dt
        return []

    def _active(self, t: float, w: float) -> list[tuple[str, Any]]:
        p = self.profile
        events: list[tuple[str, Any]] = []
        if self.state == STATE_FINISHED:
            return self._after_end(t, w)
        if self.cycle is None:
            self.cycle = new_cycle(t)
            self.confirmed = False
            if w < p.active_w:
                self.cycle["act_w"] = self.low_w
        c = self.cycle
        if w >= p.active_w and self._low():
            c.pop("act_w")  # more than a quiet programme: from now on only real work counts
        quiet = t - c["last_active"]
        if self.confirmed and quiet >= GAP_MIN_S and (self.w is None or self.w < self._act()):
            c["gaps"].append(round(quiet))
        if w >= p.heat_w and (self.w is None or self.w < p.heat_w):
            c["phases"] += 1
        c["peak"] = max(c["peak"], w)
        c["last_active"] = t
        self._door_at = None  # it went on: the door was opened in a pause
        if self.state == STATE_FINISHING:
            self.state = STATE_RUNNING
            events.append(("running", c))
        return events

    def _after_end(self, t: float, w: float) -> list[tuple[str, Any]]:
        """Activity after "done": the machine finishing off, it going on, or a new programme."""
        p = self.profile
        if self._burst is None:
            self._burst = {"t": t, "wh": 0.0, "last": t, "heat": 0.0}
        if w >= p.heat_w:
            self._burst["heat"] = 1.0
        return []

    def _check(self, t: float) -> list[tuple[str, Any]]:
        p = self.profile
        c = self.cycle
        events: list[tuple[str, Any]] = []
        if self.state == STATE_FINISHED:
            return self._check_finished(t)
        if c is None:
            return events
        quiet = t - c["last_active"] if (self.w is None or self.w < self._act()) else 0.0
        if not self.confirmed:
            low_start = self._low() and c["active_s"] >= 180 and c["wh"] >= 0.6
            if c["heat_s"] > 0 or (c["wh"] >= START_WH and t - c["start"] >= 60) or low_start:
                self.confirmed = True
                self.state = STATE_RUNNING
                events.append(("started", c))
            elif quiet >= START_QUIET_S:
                self.cycle = None
            return events
        if self._unavailable_since is not None:
            # No reading is not a rest: wait for it to come back, or give up after a while.
            if t - self._unavailable_since >= POWER_LOST_S:
                return events + self._finish(t, "power_lost")
            return events
        if t - c["start"] >= p.max_cycle_s:
            return events + self._finish(t, "timeout")
        if (self.expected_end is not None and t >= self.expected_end + OVERDUE_S and self.w is not None
                and self._low_since is not None and t - self._low_since >= OVERDUE_S):
            return events + self._finish(t, "overdue")
        if quiet <= 0:
            return events
        if self._may_finish(t):
            if self._door_at is not None and self._door_at >= c["last_active"]:
                # The door was opened in this rest and nothing happened since: it was done, and emptied then.
                events += self._finish(t, "door")
                if self.state == STATE_FINISHED:
                    self.door_opened = True
                    events += self._emptied("door")
                return events
            return events + self._finish(t, "quiet")
        heated = c["heat_s"] > 0 or not p.needs_heat or self._low()
        # "Nearly done" only after a rest longer than the programme's own pauses, so it doesn't flicker.
        if self.state == STATE_RUNNING and quiet >= max(FINISHING_AFTER_S, self.end_quiet_s * 0.75) and heated \
                and t - c["start"] >= p.min_cycle_s:
            self.state = STATE_FINISHING
            events.append(("finishing", c))
        return events

    def _may_finish(self, t: float, door: bool = False) -> bool:
        p, c = self.profile, self.cycle
        if c is None:
            return False
        if self.w is not None and self.w >= self._act():
            return False
        quiet = t - c["last_active"]
        heated = c["heat_s"] > 0 or not p.needs_heat or self._low()
        if door:
            # Not in a pause in the middle: only near the end it learned, or after a good part of the rest that means done.
            near_end = (self.progress or 0.0) >= 0.8 or quiet >= 0.5 * self.end_quiet_s
            # Never while the reading is gone: what the machine does then isn't known, so it may well still run.
            return self.w is not None and quiet >= 30 and heated and t - c["start"] >= p.min_cycle_s and near_end
        need = self.end_quiet_s if heated else max(self.end_quiet_s, 1200)
        if quiet < need:
            return False
        if self.finish_after_drying and self.w is not None and self.w > self.off_w:
            return quiet >= 4 * 3600  # still drying, but nothing dries for hours
        return True

    @property
    def off_w(self) -> float:
        """At or under this it is switched off or in standby (not drying)."""
        base = self.standby if self.standby is not None else 0.5
        return max(2.0, base * 3, base + 1.5)

    def _finish(self, t: float, reason: str) -> list[tuple[str, Any]]:
        c = self.cycle
        assert c is not None
        c["end"] = c["last_active"] if reason in ("quiet", "door", "overdue") else t
        c["end_reason"] = reason
        c["duration"] = round(c["end"] - c["start"])
        if c["duration"] < self.profile.min_cycle_s and reason in ("quiet", "door", "switch"):
            self._reset()
            return [("false_start", c)]
        self.state = STATE_FINISHED
        self.finished_at = t
        self.door_opened = reason == "door"
        self.after_bursts = 0
        self._burst = None
        self._door_at = None
        return [("finished", c)]

    def _check_finished(self, t: float) -> list[tuple[str, Any]]:
        p, b, c = self.profile, self._burst, self.cycle
        assert c is not None and self.finished_at is not None
        if b is not None:
            long_enough = b["last"] - b["t"] >= p.burst_s or b["wh"] >= 3 * START_WH or b["heat"]
            soon = b["t"] - self.finished_at <= RESUME_WINDOW_S
            if c["end_reason"] == "power_lost":
                # Running the moment the reading came back: it never stopped, the reading was only gone.
                soon = soon or (self._back_at is not None and b["t"] - self._back_at <= 120
                                and b["t"] - c["start"] < p.max_cycle_s)
            if long_enough and soon and not self.door_opened and c["end_reason"] in ("quiet", "forced", "power_lost"):
                return self._resume(t)
            if long_enough:
                # A new programme: the last one was emptied without anyone telling.
                events = self._emptied("new")
                self.cycle = new_cycle(b["t"])
                self.cycle["wh"] = b["wh"]
                self.cycle["last_active"] = b["last"]
                self.cycle["heat_s"] = 60.0 if b["heat"] else 0.0
                return events + self._check(t)
            if self.w is not None and self.w < self._fin_act() and t - b["last"] >= 60:
                self.after_bursts += 1
                self._burst = None
        if t - self.finished_at >= FINISHED_KEEP_S:
            return self._emptied("timeout")
        return []

    def _resume(self, t: float) -> list[tuple[str, Any]]:
        """It wasn't done: the rest it took is part of the programme."""
        c, b = self.cycle, self._burst
        assert c is not None and b is not None
        if c["end_reason"] != "power_lost":  # time without a reading is no rest
            c["gaps"].append(round(b["t"] - c["last_active"]))
        c["resumed"] += 1
        c["wh"] += b["wh"]
        c["last_active"] = b["last"]
        if b["heat"]:
            c["phases"] += 1
        c["end"] = c["end_reason"] = None
        c.pop("duration", None)
        self._burst = None
        self.finished_at = None
        self.state = STATE_RUNNING
        return [("resumed", c)]

    def _emptied(self, how: str) -> list[tuple[str, Any]]:
        """how: "door", "button", "new" (a new programme started) or "timeout" (nobody said, for hours)."""
        self._low_blocked = self.w is not None and self.w > self.off_w
        self._reset()
        return [("emptied", how)]

    def _reset(self) -> None:
        self.state = STATE_OFF
        self.cycle = None
        self.confirmed = False
        self.finished_at = None
        self._burst = None
        self._door_at = None
        self.progress = None
        self.expected_end = None

    # ---------- keeping it over a restart ----------

    def dump(self) -> dict[str, Any]:
        return {
            "state": self.state, "cycle": self.cycle, "confirmed": self.confirmed, "t": self.t, "w": self.w,
            "standby": self.standby, "finished_at": self.finished_at, "door_opened": self.door_opened,
        }

    def load(self, data: dict[str, Any] | None, now: float) -> None:
        if not data:
            return
        self.standby = data.get("standby", self.standby)
        state = data.get("state", STATE_OFF)
        if state == STATE_OFF or data.get("cycle") is None:
            return
        # Home Assistant was off for a while: what happened meanwhile is unknown, so the time is counted as lost.
        self.state = state
        self.cycle = data["cycle"]
        self.confirmed = bool(data.get("confirmed"))
        self.finished_at = data.get("finished_at")
        self.door_opened = bool(data.get("door_opened"))
        self.t = now
        self.w = None
        if self.state in (STATE_RUNNING, STATE_FINISHING) and data.get("t"):
            self.cycle["lost_s"] += max(0.0, now - data["t"])
            self._unavailable_since = now
        if self.state in (STATE_RUNNING, STATE_FINISHING):
            self.cycle["last_active"] = max(self.cycle["last_active"], now)  # the time it was off is no rest


def _spread(curve: list[float], a: float, b: float, w: float) -> None:
    """Add w watts from a to b seconds (since start) into a curve of watt-hours per minute."""
    while a < b:
        i = int(a // 60)
        edge = min(b, (i + 1) * 60)
        while len(curve) <= i:
            curve.append(0.0)
        curve[i] += w * (edge - a) / 3600
        a = edge
