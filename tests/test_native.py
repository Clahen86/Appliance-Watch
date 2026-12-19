"""The machine's own word (Miele, Home Connect, LG, SmartThings): time left and programme from the first run, done when
it says so."""

from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

from freezegun.api import FrozenDateTimeFactory
from pytest_homeassistant_custom_component.common import MockConfigEntry

from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.util import dt as dt_util

from custom_components.appliance_watch import native
from custom_components.appliance_watch.const import DOMAIN, EVENT_FINISHED

from .test_init import POWER, _run, _setup

NOW = datetime(2026, 12, 19, 12, 0, tzinfo=timezone.utc)


def _st(state, **attrs):
    return SimpleNamespace(state=state, attributes=attrs)


def test_roles_home_connect_miele_smartthings():
    hc = [{"entity_id": "sensor.opvasker_operation_state", "translation_key": "operation_state"},
          {"entity_id": "sensor.opvasker_program_finish_time", "translation_key": "program_finish_time", "device_class": "timestamp"},
          {"entity_id": "sensor.opvasker_program_progress", "translation_key": "program_progress", "unit": "%"},
          {"entity_id": "select.opvasker_active_program", "translation_key": "active_program"},
          {"entity_id": "sensor.opvasker_door", "translation_key": "door"}]
    assert native.roles(hc, lambda e: None) == {"status": "sensor.opvasker_operation_state", "end": "sensor.opvasker_program_finish_time",
                                                "program": "select.opvasker_active_program"}
    miele = [{"entity_id": "sensor.washer", "translation_key": "status"},
             {"entity_id": "sensor.washer_remaining_time", "translation_key": "remaining_time", "device_class": "duration", "unit": "min"},
             {"entity_id": "sensor.washer_program", "translation_key": "program_id"},
             {"entity_id": "sensor.washer_program_phase", "translation_key": "program_phase"}]
    r = native.roles(miele, lambda e: None)
    assert r == {"status": "sensor.washer", "left": "sensor.washer_remaining_time", "program": "sensor.washer_program"}
    st = [{"entity_id": "sensor.washer_machine_state", "translation_key": "machine_state"},
          {"entity_id": "sensor.washer_completion_time", "translation_key": "completion_time", "device_class": "timestamp"}]
    assert native.roles(st, lambda e: None) == {"status": "sensor.washer_machine_state", "end": "sensor.washer_completion_time"}
    assert native.roles([{"entity_id": "sensor.plug_power", "device_class": "power", "unit": "W"}], lambda e: None) == {}


def test_read_end_left_status_program():
    s = {"sensor.s": _st("BSH.Common.EnumType.OperationState.Run"), "sensor.e": _st((NOW + timedelta(minutes=42)).isoformat()),
         "select.p": _st("Dishcare.Dishwasher.Program.Eco50"), "sensor.l": _st("30", unit_of_measurement="min")}
    out = native.read({"status": "sensor.s", "end": "sensor.e", "program": "select.p"}, s.get, NOW)
    assert out == {"status": "run", "end": NOW + timedelta(minutes=42), "program": "Eco 50"}
    out = native.read({"left": "sensor.l"}, s.get, NOW)
    assert out["end"] == NOW + timedelta(minutes=30)
    assert native.status_of("program_ended") == "done" and native.status_of("in_use") == "run"
    assert native.status_of("waiting_to_start") == "idle" and native.status_of("unavailable") is None
    assert native.pretty_program("cotton_eco") == "Cotton eco"


def test_find_by_kind_and_area():
    rows = lambda p: [{"entity_id": f"sensor.{p}_operation_state", "translation_key": "operation_state"}]  # noqa: E731
    devs = [{"id": "plug", "name": "Opvasker stik", "area": "kok", "rows": rows("plug")},
            {"id": "a", "name": "Bosch Dishwasher", "area": "kok", "rows": rows("a")},
            {"id": "b", "name": "Dishwasher", "area": "kaelder", "rows": rows("b")},
            {"id": "c", "name": "Washer", "area": "kok", "rows": rows("c")}]
    words = ("opvask", "dishwasher")
    assert native.find(devs, words, "plug", "kok", lambda e: None)[0] == "a"
    assert native.find(devs, words, "plug", None, lambda e: None)[0] is None  # two and nothing to tell them apart
    robot = [{"id": "r", "name": "Roborock Qrevo S", "area": "kok",
              "rows": [{"entity_id": "sensor.roborock_status", "translation_key": "status"},
                       {"entity_id": "sensor.roborock_mop_washing_remaining_time", "device_class": "duration", "unit": "s"}]}]
    assert native.find(robot, ("washer", "washing"), None, "kok", lambda e: None)[0] is None


async def _device(hass: HomeAssistant, entry_id: str):
    other = MockConfigEntry(domain="home_connect")
    other.add_to_hass(hass)
    d = dr.async_get(hass).async_get_or_create(config_entry_id=other.entry_id, identifiers={("home_connect", "x")}, name="Bosch Dishwasher")
    reg = er.async_get(hass)
    for uid, dom, key, dc in (("s", "sensor", "operation_state", None), ("e", "sensor", "program_finish_time", "timestamp"),
                              ("p", "select", "active_program", None)):
        e = reg.async_get_or_create(dom, "home_connect", uid, device_id=d.id, config_entry=other, translation_key=key,
                                    suggested_object_id=f"opvasker_{key}", original_device_class=dc)
        hass.states.async_set(e.entity_id, "Ready" if key == "operation_state" else "unknown", {"device_class": dc} if dc else {})
    return "sensor.opvasker_operation_state", "sensor.opvasker_program_finish_time", "select.opvasker_active_program"


async def test_machine_uses_its_own_word(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    await hass.config.async_set_time_zone("Europe/Copenhagen")
    freezer.move_to("2026-11-06 12:00:00+01:00")
    status, end, prog = await _device(hass, "x")
    entry = await _setup(hass)
    m = entry.runtime_data
    assert m.native == {"status": status, "end": end, "program": prog}
    finished = []
    hass.bus.async_listen(EVENT_FINISHED, finished.append)
    hass.states.async_set(status, "BSH.Common.EnumType.OperationState.Run")
    hass.states.async_set(prog, "Dishcare.Dishwasher.Program.Eco50")
    ends = dt_util.utcnow() + timedelta(minutes=150)
    hass.states.async_set(end, ends.isoformat(), {"device_class": "timestamp"})
    await _run(hass, freezer, 1900, 30)
    snap = m.snapshot()
    assert snap["program"] == "Eco 50" and snap["native"] is True
    assert abs((datetime.fromisoformat(snap["finish_time"]) - ends).total_seconds()) < 1  # right from the first run
    hass.states.async_set(status, "BSH.Common.EnumType.OperationState.Finished")
    await hass.async_block_till_done()
    assert m.state == "finished" and len(finished) == 1
    assert finished[0].data["program"] == "Eco 50" and finished[0].data["reason"] == "device"
    assert m.cycles[-1]["clean"] is True


async def test_none_turns_it_off(hass: HomeAssistant) -> None:
    await _device(hass, "x")
    entry = await _setup(hass, native_device="none")
    assert entry.runtime_data.native == {}
