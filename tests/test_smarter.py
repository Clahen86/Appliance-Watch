"""The smarter parts: new machines, a door during an outage, "not done", care, wash temperature, the honest range,
the cheapest start with a deadline and a gap, and the watched pumps, hot tub and freezer."""

from datetime import datetime, timedelta, timezone
from unittest.mock import patch

from custom_components.appliance_watch import learning, prices
from custom_components.appliance_watch.const import PROFILES, STATE_ALERT, STATE_FINISHED, STATE_OFF
from custom_components.appliance_watch.detector import Detector
from custom_components.appliance_watch.hub import guess_kind
from custom_components.appliance_watch.watcher import Watcher

T0 = 1_780_000_000.0


def feed(d, points, step=30):
    """points: [(seconds, watts)] held until the next; ticks every step seconds. Returns the events."""
    out, t = [], T0
    for i, (secs, w) in enumerate(points):
        out += d.sample(t, w)
        end = t + secs
        while t + step <= end:
            t += step
            out += d.tick(t)
        t = end
    return out


def test_charger_done_when_it_tapers_to_a_trickle():
    d = Detector(PROFILES["charger"])
    ev = feed(d, [(3 * 3600, 120.0), (1800, 40.0), (900, 15.0), (3600, 3.0)])
    assert [e for e, _ in ev if e in ("started", "finished")] == ["started", "finished"]


def test_kettle_boils_and_is_done():
    d = Detector(PROFILES["kettle"])
    ev = feed(d, [(150, 2200.0), (120, 0.0)], step=5)
    assert [e for e, _ in ev if e in ("started", "finished")] == ["started", "finished"]


def test_slow_cooker_is_not_done_in_its_thermostat_rests():
    d = Detector(PROFILES["slowcooker"])
    pts = [(900, 180.0)] + [(600, 0.5), (300, 180.0)] * 10 + [(3600, 0.3)]
    ev = feed(d, pts)
    assert [e for e, _ in ev if e in ("started", "finished")] == ["started", "finished"]


def test_new_machines_are_found_by_name_and_a_car_charger_is_not():
    assert guess_kind("sensor.elkedel_power") == "kettle"
    assert guess_kind("sensor.automower_effekt") == "charger"
    assert guess_kind("sensor.boblebad_power") == "spa" and guess_kind("sensor.space_heater") != "spa"
    assert guess_kind("sensor.akvarie_pumpe") == "aquarium"
    assert guess_kind("sensor.drænpumpe_power") == "pump"
    assert guess_kind("sensor.easee_charger_power") == "other"  # Energy Pilot's


def test_door_opened_while_the_reading_is_gone_never_finishes():
    d = Detector(PROFILES["dishwasher"])
    feed(d, [(1200, 1900.0), (300, 5.0)])
    assert d.state != STATE_FINISHED
    t = T0 + 1500
    d.sample(t, None)
    assert d.door(t + 400, True) == [] and d.state != STATE_FINISHED


def test_not_done_tap_takes_the_run_back():
    d = Detector(PROFILES["washer"])
    ev = feed(d, [(1800, 500.0), (900, 0.5)])
    assert d.state == STATE_FINISHED and any(e == "finished" for e, _ in ev)
    ev2 = d.still_running(T0 + 2800)
    assert [e for e, _ in ev2] == ["resumed"] and d.cycle["gaps"]


def test_wash_temperature_from_its_heating():
    curve = [800 / 60] * 0 + [2000 / 60] * 14 + [300 / 60] * 60  # 14 min heating at 2 kW ≈ 467 Wh: about 40°
    assert learning.wash_temp({"curve": curve}, 800) == 40
    assert learning.wash_temp({"curve": [300 / 60] * 60}, 800) == 20


def test_honest_range_from_earlier_runs():
    runs = [{"curve": [10.0] * n, "duration": n * 60} for n in (90, 100, 110, 95, 105)]
    early, late = learning.remaining_range({"wh": 500.0}, runs)  # 50 minutes in by energy
    assert 35 * 60 <= early <= late <= 65 * 60


def test_care_counts_runs_and_is_sooner_without_hot_washes():
    items = learning.care_due("washer", 30, 0, {}, hot_share=0.5)
    assert items[0]["task"] == "drum" and items[0]["due"]
    assert learning.care_due("washer", 16, 0, {}, hot_share=0.0)[0]["due"]  # never hot: every 15
    assert not learning.care_due("washer", 16, 0, {}, hot_share=0.5)[0]["due"]
    assert not learning.care_due("dishwasher", 40, 0, {"filter": {"at_count": 20}}, None)[0]["due"]


def test_cheapest_start_respects_finish_by_and_skips_a_gap():
    now = datetime(2026, 12, 4, 12, 0, tzinfo=timezone.utc)
    rows = []
    for h in range(24):
        if h == 3:
            continue  # a gap in the forecast
        price = 0.5 if h in (8, 9) else 3.0
        rows.append((now + timedelta(hours=h), now + timedelta(hours=h + 1), price))
    curve = [10.0] * 60
    with patch("custom_components.appliance_watch.prices.dt_util.utcnow", return_value=now):
        best = prices.cheapest(curve, rows)
        assert best and datetime.fromisoformat(best["start"]).hour in (20, 21)  # after the gap: 8-9 h from now
        limited = prices.cheapest(curve, rows, finish_by=now + timedelta(hours=6))
        assert limited is not None and datetime.fromisoformat(limited["start"]) + timedelta(hours=1) <= now + timedelta(hours=6)


def test_pump_starting_far_more_often_than_usual():
    w = Watcher("pump", PROFILES["pump"].active_w)
    t = T0
    for h in range(4 * 24):  # four days: a short run every two hours
        if h % 2 == 0:
            w.sample(t, 600.0)
            w.sample(t + 60, 0.0)
        w.tick(t + 3500)
        t += 3600
    ev = []
    for i in range(8):  # now a start every 6 minutes
        ev += w.sample(t, 600.0) + w.sample(t + 40, 0.0)
        t += 360
    assert ("alert", "often") in ev and w.state == STATE_ALERT


def test_aquarium_pump_stopping_is_told_within_minutes():
    w = Watcher("aquarium", PROFILES["aquarium"].active_w)
    w.sample(T0, 8.0)
    assert w.tick(T0 + 3600) == []
    w.sample(T0 + 3600, 0.0)
    assert w.tick(T0 + 3600 + 11 * 60) == [("alert", "stopped")]
    assert w.sample(T0 + 3600 + 12 * 60, 8.0) == [("ok", "stopped")]


def test_hot_tub_told_when_warm():
    w = Watcher("spa", PROFILES["spa"].active_w)
    w.sample(T0, 150.0)
    w.sample(T0 + 60, 3000.0)
    ev = w.sample(T0 + 60 + 2 * 3600, 150.0)
    assert ("ready", "warm") in ev and w.state == STATE_FINISHED


def test_freezer_running_more_than_its_own_normal():
    w = Watcher("freezer", PROFILES["freezer"].active_w)
    day = 86400
    for d in range(14):
        share = 0.3 if d < 11 else 0.6  # the last three days run twice as much
        w.days[datetime.fromtimestamp(T0 + d * day).date().isoformat()] = share * day
    assert w._runs_more(T0 + 14 * day)


def test_charger_trickle_after_done_never_starts_it_again():
    d = Detector(PROFILES["charger"])
    ev = feed(d, [(3 * 3600, 100.0), (4 * 3600, 10.0)])  # a steady 10 W keep-alive after a 100 W charge
    assert [e for e, _ in ev if e in ("started", "finished", "resumed")] == ["started", "finished"]


def test_slow_cooker_may_run_twelve_hours():
    d = Detector(PROFILES["slowcooker"])
    ev = feed(d, [(600, 180.0), (300, 0.5)] * 48 + [(3600, 0.3)])
    reasons = [c["end_reason"] for e, c in ev if e == "finished"]
    assert reasons == ["quiet"]


def test_cheapest_never_runs_into_the_quiet_hours():
    now = datetime(2026, 12, 4, 20, 50, tzinfo=timezone.utc)
    rows = [(now + timedelta(hours=h), now + timedelta(hours=h + 1), 1.0 + h * 0.01) for h in range(24)]
    with patch("custom_components.appliance_watch.prices.dt_util.utcnow", return_value=now), \
            patch("custom_components.appliance_watch.prices.dt_util.as_local", side_effect=lambda x: x):
        best = prices.cheapest([10.0] * 14, rows, quiet=(21 * 60, 7 * 60 + 30))  # 20:50 + 14 min would end 21:04
        start = datetime.fromisoformat(best["start"])
        assert start.date() > now.date() and start.hour * 60 + start.minute >= 450  # not 20:50 (it would end at 21:04)
