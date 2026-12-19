"""The machine's own word: a connected dishwasher, washer or dryer (Miele, Home Connect, LG ThinQ, SmartThings, …) tells
its programme, its time left and when it is done. Read when the power plug's machine has a device like that - then the
time left is right from the first run, and "done" is the machine's own.

Pure where it can be: find() takes the registry's rows, read() a state getter - so it is tested without Home Assistant."""

from __future__ import annotations

import re
from datetime import datetime, timedelta, timezone
from typing import Any, Callable

# Status values meaning "it runs" and "it is done" across the brands (lower case, spaces as "_").
RUN = {"run", "running", "in_use", "inuse", "on_going", "ongoing", "pause", "paused", "washing", "wash", "rinse", "rinsing",
       "spin", "spinning", "drying", "dry", "pre_wash", "prewash", "main_wash", "cooling", "heating", "cool_down",
       "program_running", "programrunning", "busy", "active", "detecting", "soaking", "steam", "airwash", "refresh",
       "rinse_hold", "rinsehold", "reserved_run", "aborting"}
DONE = {"finished", "finish", "program_ended", "programended", "end", "ended", "done", "complete", "completed",
        "cycle_finished", "end_of_cycle", "endofcycle", "program_finished"}
UNSET = {"", "unknown", "unavailable", "none", "null", "-"}

_END = re.compile(r"finish|completion|end_?time|_end$|done_?at|ready_?at|færdig|fertig")
_LEFT = re.compile(r"remain|time_?left|_left$|rest_?tid|restzeit|resttid")
_STATUS = re.compile(r"operation_?state|machine_?state|current_?status|run_?state|job_?state|program_?status|^status$|_status$|_state$")
_PROGRAM = re.compile(r"(active|selected|current)?_?(program|programme|cycle|course)(_?id)?$|_program_?name$")
_NOT_PROGRAM = re.compile(r"phase|progress|finish|remain|time|count|option|state|status|duration")
_UNIT_S = {"s": 1, "sec": 1, "min": 60, "h": 3600, "d": 86400}


def _key(row: dict[str, Any]) -> str:
    """What an entity is about: its translation key, else the end of its entity id."""
    return str(row.get("translation_key") or row["entity_id"].split(".", 1)[1]).lower()


def roles(rows: list[dict[str, Any]], states: Callable[[str], Any]) -> dict[str, str]:
    """{"end"|"left"|"status"|"program": entity_id} among one device's entities (rows: entity_id, translation_key,
    device_class, unit)."""
    out: dict[str, str] = {}
    for r in sorted(rows, key=lambda r: r["entity_id"]):
        e, k, dc, unit = r["entity_id"], _key(r), r.get("device_class"), str(r.get("unit") or "").lower()
        dom = e.split(".", 1)[0]
        if dom == "sensor" and dc == "timestamp" and _END.search(k):
            out.setdefault("end", e)
        elif dom == "sensor" and (dc == "duration" or unit in _UNIT_S) and _LEFT.search(k):
            out.setdefault("left", e)
        elif dom == "sensor" and _STATUS.search(k) and not _LEFT.search(k) and dc != "timestamp":
            # the general state before a sub-state: "operation_state" before "door_state"
            if "door" not in k and "lock" not in k and "remote" not in k and "child" not in k:
                if "status" not in out or k in ("status", "operation_state", "machine_state", "current_status", "run_state"):
                    out["status"] = e
        elif dom in ("sensor", "select") and _PROGRAM.search(k) and not _NOT_PROGRAM.search(k.replace("program", "")):
            if "program" not in out or k.startswith("active"):
                out["program"] = e
    return out if ("end" in out or "left" in out or "status" in out) else {}


def find(devices: list[dict[str, Any]], words: tuple[str, ...], power_device: str | None, power_area: str | None,
         states: Callable[[str], Any]) -> tuple[str | None, dict[str, str]]:
    """The device that is this machine (its name says the kind; the same area as the plug when there are several) and
    its roles. devices: [{id, name, area, rows}] - the plug's own device is never it."""
    cands = []
    for d in devices:
        if d["id"] == power_device:
            continue
        # by the device's own name or model only: an entity called "…_mop_washing_…" on a robot vacuum isn't a washer
        name = " ".join(str(d.get(k) or "") for k in ("name", "model")).lower()
        if not any(w in name for w in words):
            continue
        if r := roles(d["rows"], states):
            cands.append((d, r))
    if len(cands) > 1 and power_area:
        same = [c for c in cands if c[0].get("area") == power_area]
        cands = same or cands
    if len(cands) != 1:
        return None, {}
    return cands[0][0]["id"], cands[0][1]


def _num(v: Any) -> float | None:
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def status_of(value: Any) -> str | None:
    """"run", "done", "idle" or None (not known)."""
    v = re.sub(r"[\s\-]+", "_", str(value or "").strip().lower())
    v = v.rsplit(".", 1)[-1]  # Home Connect: "BSH.Common.EnumType.OperationState.Run"
    if v in UNSET:
        return None
    if v in DONE:
        return "done"
    if v in RUN:
        return "run"
    return "idle"


def pretty_program(value: Any) -> str | None:
    """A readable programme name: "Dishcare.Dishwasher.Program.Eco50" -> "Eco 50", "cotton_eco" -> "Cotton eco"."""
    v = str(value or "").strip()
    if v.lower() in UNSET:
        return None
    v = v.rsplit(".", 1)[-1]
    v = re.sub(r"(?<=[a-z])(?=[A-Z0-9])|(?<=[0-9])(?=[A-Za-z])", " ", v).replace("_", " ").strip()
    return v[:1].upper() + v[1:] if v else None


def read(ents: dict[str, str], state: Callable[[str], Any], now: datetime) -> dict[str, Any]:
    """{"status", "end", "program"} now. state(entity_id) -> a State or None."""
    out: dict[str, Any] = {"status": None, "end": None, "program": None}
    if (e := ents.get("status")) and (s := state(e)) is not None:
        out["status"] = status_of(s.state)
    if (e := ents.get("end")) and (s := state(e)) is not None and str(s.state).lower() not in UNSET:
        try:
            end = datetime.fromisoformat(str(s.state).replace("Z", "+00:00"))
            end = end if end.tzinfo else end.replace(tzinfo=timezone.utc)
            if end > now - timedelta(minutes=1) and end < now + timedelta(hours=24):
                out["end"] = end
        except ValueError:
            pass
    if out["end"] is None and (e := ents.get("left")) and (s := state(e)) is not None:
        v = _num(s.state)
        unit = str(s.attributes.get("unit_of_measurement") or "min").lower()
        if v is not None and 0 < v * _UNIT_S.get(unit, 60) < 24 * 3600:
            out["end"] = now + timedelta(seconds=v * _UNIT_S.get(unit, 60))
    if (e := ents.get("program")) and (s := state(e)) is not None:
        out["program"] = pretty_program(s.state)
    return out
