"""Constants for Appliance Watch."""

from __future__ import annotations

from dataclasses import dataclass

DOMAIN = "appliance_watch"
SIGNAL_UPDATE = f"{DOMAIN}_update_{{}}"
EVENT_STARTED = f"{DOMAIN}_started"
EVENT_FINISHED = f"{DOMAIN}_finished"
EVENT_EMPTIED = f"{DOMAIN}_emptied"
EVENT_INTERRUPTED = f"{DOMAIN}_interrupted"  # a run that ended without being done: the reading lost, or ran too long
EVENT_ALERT = f"{DOMAIN}_alert"  # a watched machine (freezer, dehumidifier): trouble, or working again
ACTION_EMPTIED = "APPLIANCE_WATCH_EMPTIED_"
ACTION_STILL = "APPLIANCE_WATCH_STILL_"  # "it isn't done" from the push

CONF_POWER = "power_sensor"
CONF_ENERGY = "energy_sensor"
CONF_DOOR = "door_sensor"
CONF_SWITCH = "switch"
CONF_KIND = "kind"
CONF_SPEAKER = "speaker"
CONF_FINISH_DRY = "finish_after_drying"  # this machine's own "done when the drying is over": "on", "off", gone = as in the settings
CONF_NATIVE = "native_device"  # the machine's own device (Miele, Home Connect …): "" finds it, "none" leaves it out

# Global settings (panel ⚙️), kept in the integration's own store.
SET_NOTIFY = "notify"
SET_ONLY_HOME = "only_home"
SET_REMIND = "remind_minutes"
SET_PRICE = "price_sensor"  # a price sensor, or "energy_pilot" (Energy Pilot's total price)
SET_PRICE_ADD = "price_add"  # grid tariff and taxes per kWh, on top of a spot price
SET_PRICE_VAT = "price_vat"  # VAT in %, on top of a spot price
SET_PEAK_ADD = "price_peak_add"  # extra per kWh in a dearer period (e.g. 17-21)
SET_PEAK_FROM = "price_peak_from"
SET_PEAK_TO = "price_peak_to"
SET_AI = "ai_task"
SET_CHEAP = "cheap_saving"
SET_NOTIFY_START = "notify_start"
SET_FINISH_AFTER_DRY = "finish_after_drying"
SET_SPEAKERS = "speakers"
SET_TTS = "tts"
SET_SAY = "say"
SET_SAY_HOME = "say_only_home"
SET_QUIET = "quiet"
SET_QUIET_FROM = "quiet_from"
SET_QUIET_TO = "quiet_to"
SAY_KINDS = ["done", "soon", "remind", "dryer", "emptied", "started"]
DEFAULT_SETTINGS = {
    SET_NOTIFY: [],
    SET_ONLY_HOME: True,
    SET_REMIND: 60,
    SET_PRICE: None,
    SET_PRICE_ADD: 0.0,
    SET_PRICE_VAT: 0.0,
    SET_PEAK_ADD: 0.0,
    SET_PEAK_FROM: "17:00",
    SET_PEAK_TO: "21:00",
    SET_AI: None,
    SET_CHEAP: 1.0,
    SET_NOTIFY_START: False,
    SET_FINISH_AFTER_DRY: False,
    SET_SPEAKERS: [],
    SET_TTS: None,
    SET_SAY: {"done": True, "soon": True, "remind": True, "dryer": True, "emptied": False, "started": False},
    SET_SAY_HOME: True,
    SET_QUIET: True,
    SET_QUIET_FROM: "22:00",
    SET_QUIET_TO: "07:00",
}

KIND_DISHWASHER = "dishwasher"
KIND_WASHER = "washer"
KIND_DRYER = "dryer"
KIND_WASHER_DRYER = "washer_dryer"
KIND_PRINTER = "printer"
KIND_OVEN = "oven"
KIND_COFFEE = "coffee"
KIND_DEHUMIDIFIER = "dehumidifier"
KIND_FREEZER = "freezer"
KIND_CHARGER = "charger"  # e-bike, tools, robot mower: done when the battery is full
KIND_SLOWCOOKER = "slowcooker"  # slow cooker, rice cooker, multicooker: hours of on-and-off heat
KIND_KETTLE = "kettle"
KIND_PUMP = "pump"  # drain/sump, well or circulation pump: runs too often, nonstop, or stopped
KIND_SPA = "spa"  # hot tub: told when it is warm
KIND_AQUARIUM = "aquarium"  # aquarium or pond pump: must always run
KIND_OTHER = "other"
KINDS = [KIND_DISHWASHER, KIND_WASHER, KIND_DRYER, KIND_WASHER_DRYER, KIND_PRINTER, KIND_OVEN, KIND_COFFEE,
         KIND_SLOWCOOKER, KIND_KETTLE, KIND_CHARGER, KIND_DEHUMIDIFIER, KIND_FREEZER, KIND_PUMP, KIND_SPA, KIND_AQUARIUM,
         KIND_OTHER]
# Machines that run all the time: watched for trouble (stopped, never stops, tank full) instead of cycles.
WATCH_KINDS = {KIND_DEHUMIDIFIER, KIND_FREEZER, KIND_PUMP, KIND_SPA, KIND_AQUARIUM}
# Done is told, but there is nothing to empty: ready again by itself a little after.
AUTO_EMPTY = {KIND_KETTLE, KIND_CHARGER}

STATE_OFF = "off"
STATE_RUNNING = "running"
STATE_FINISHING = "finishing"
STATE_FINISHED = "finished"
STATE_ALERT = "alert"
STATES = [STATE_OFF, STATE_RUNNING, STATE_FINISHING, STATE_FINISHED, STATE_ALERT]

# Words in a sensor, device or area name that tell which machine it is. Danish, English, German, Swedish, Dutch.
KIND_WORDS = {
    KIND_DISHWASHER: ("opvask", "dishwasher", "geschirr", "diskmaskin", "vaatwas", "oppvask", "dish"),
    KIND_DRYER: ("tørretumbler", "torretumbler", "tumbler", "tørre", "dryer", "trockner", "torktumlare", "droger"),
    KIND_WASHER: ("vaskemaskine", "vaskemask", "washer", "washing", "waschmaschine", "tvättmaskin", "wasmachine",
                  "laundry", "vasketøj", "vaskemaskin", "lave-linge", "lave_linge"),
    KIND_WASHER_DRYER: ("vasketørre", "vaske-tørre", "vaske_tørre", "vasketorre", "washer_dryer", "washer-dryer", "washerdryer",
                        "waschtrockner", "kombimaskin", "tvättork", "was-droog", "wasdroog", "lavante-séchante", "lavante_sechante"),
    KIND_PRINTER: ("3d_print", "3d-print", "3dprint", "3d print", "printer_3d", "bambu", "prusa", "creality", "octoprint", "klipper",
                   "voron", "ender", "anycubic", "elegoo", "druck"),
    KIND_OVEN: ("airfryer", "air_fryer", "air fryer", "heißluft", "airfry", "ovn", "oven", "backofen", "ugn", "four", "brødmaskine",
                "brodmaskine", "bread", "brotback", "brödmaskin", "broodbak", "machine_a_pain"),
    KIND_COFFEE: ("kaffe", "coffee", "espresso", "kaffee", "koffie", "café", "cafe", "nespresso", "moccamaster", "barista", "senseo"),
    KIND_DEHUMIDIFIER: ("affugter", "dehumid", "luftentfeuchter", "avfuktare", "avfukter", "ontvochtiger", "déshumid", "deshumid",
                        "affugt"),
    KIND_FREEZER: ("fryser", "freezer", "gefrier", "frys", "vriezer", "congélateur", "congelateur", "køleskab", "koeleskab", "kyl",
                   "fridge", "refrigerator", "kühlschrank", "kuhlschrank", "kjøleskap", "koelkast", "réfrigérateur", "frigo"),
    KIND_CHARGER: ("oplader", "batterilader", "charger", "ladegerät", "ladegerat", "laddare", "oplaadstation",
                   "chargeur", "automower", "robotklipper", "robotplæneklipper", "robotplaeneklipper", "mähroboter", "mahroboter",
                   "robotgräsklippare", "gressklipper", "maaier", "tondeuse", "elcykel", "ebike", "e-bike", "e_bike",
                   "akku", "værktøjsbatteri"),
    KIND_SLOWCOOKER: ("slowcooker", "slow_cooker", "slow cooker", "langtidsgryde", "crockpot", "crock_pot", "schongarer",
                      "långkok", "langkok", "riskoger", "rice_cooker", "rice cooker", "reiskocher", "riskokare", "rijstkoker",
                      "cuiseur", "multicooker", "instant_pot", "instantpot", "mijoteuse"),
    KIND_KETTLE: ("elkedel", "kettle", "wasserkocher", "vattenkokare", "vannkoker", "waterkoker", "bouilloire"),
    KIND_PUMP: ("drænpumpe", "draenpumpe", "pumpesump", "dykpumpe", "brøndpumpe", "brondpumpe", "cirkulationspumpe", "sump_pump",
                "sump pump", "sumppump", "well_pump", "well pump", "circulation_pump", "circulation pump", "tauchpumpe",
                "brunnenpumpe", "umwälzpumpe", "umwalzpumpe", "dränkpump", "brunnspump", "cirkulationspump", "drenspumpe",
                "dompelpomp", "circulatiepomp", "grundfos", "pumpe"),
    KIND_SPA: ("boblebad", "hot_tub", "hot tub", "hottub", "jacuzzi", "whirlpool", "badestamp", "bubbelpool", "badtunna",
               "bubbelbad", "spa"),
    KIND_AQUARIUM: ("akvarie", "akvarium", "aquarium", "dampumpe", "damfilter", "pond", "teichpumpe", "teichfilter", "dammpump",
                    "vijverpomp", "bassin"),
}
# The order words are tried: the more particular before the general ("vaske-tørre" before "vask" and "tørre").
KIND_ORDER = (KIND_WASHER_DRYER, KIND_DISHWASHER, KIND_DRYER, KIND_WASHER, KIND_PRINTER, KIND_DEHUMIDIFIER, KIND_FREEZER,
              KIND_SLOWCOOKER, KIND_KETTLE, KIND_COFFEE, KIND_OVEN, KIND_AQUARIUM, KIND_SPA, KIND_CHARGER, KIND_PUMP)
# A car's charger is Energy Pilot's - never taken for a battery charger here.
NOT_APPLIANCE = ("elbil", "wallbox", "easee", "zaptec", "go-e", "go_e", "tesla", "ev_charger", "ev charger", "evse",
                 "ladeboks", "ladestander", "laddbox", "ohme", "myenergi", "zappi", "chargepoint", "ocpp", "vehicle")


@dataclass(frozen=True)
class Profile:
    """How a kind of machine behaves. Levels are learned per machine on top of this."""

    active_w: float  # above this the machine is doing something (pump, motor, heat)
    heat_w: float  # above this it heats
    end_quiet_s: float  # quiet this long = done, until the programme's own gaps are learned
    min_quiet_s: float  # never shorter than this, however well a programme is known
    needs_heat: bool  # only done after it has heated (a dishwasher always heats; a cold wash doesn't)
    min_cycle_s: float  # shorter than this was not a programme
    burst_s: float  # activity shorter than this after the end is the machine finishing off (pump, anti-crease)
    rel_end: float = 0.0  # a charger: below this share of its peak it is only keeping the battery topped up (= done)
    max_cycle_s: float = 10 * 3600  # longer than this is no programme (a slow cooker or a charger may run all day)


PROFILES = {
    KIND_DISHWASHER: Profile(25, 800, 600, 240, True, 600, 180),
    KIND_WASHER: Profile(25, 800, 480, 240, False, 600, 120),
    KIND_DRYER: Profile(25, 400, 300, 180, False, 600, 240),
    KIND_WASHER_DRYER: Profile(25, 700, 600, 240, False, 900, 240),  # washes, then dries: long rests between
    KIND_PRINTER: Profile(15, 150, 300, 120, False, 600, 60),  # heated bed, then a long low steady print
    KIND_OVEN: Profile(30, 600, 240, 120, True, 300, 60),  # airfryer, oven, bread machine
    KIND_COFFEE: Profile(20, 500, 90, 60, True, 45, 30),
    KIND_DEHUMIDIFIER: Profile(40, 2000, 900, 900, False, 600, 0),  # watched, not cycles
    KIND_FREEZER: Profile(25, 2000, 900, 900, False, 300, 0),  # watched, not cycles
    KIND_CHARGER: Profile(4, 100000, 600, 300, False, 900, 120, rel_end=0.12, max_cycle_s=20 * 3600),  # steady, then tapers off to a trickle
    KIND_SLOWCOOKER: Profile(20, 150, 1500, 900, True, 1800, 120, max_cycle_s=16 * 3600),  # hours of heat in short bursts with long rests
    KIND_KETTLE: Profile(200, 1000, 20, 15, True, 40, 10),  # a couple of minutes at full power
    KIND_PUMP: Profile(15, 100000, 900, 900, False, 30, 0),  # watched, not cycles
    KIND_SPA: Profile(40, 1200, 900, 900, False, 600, 0),  # watched: told when it is warm
    KIND_AQUARIUM: Profile(3, 100000, 900, 900, False, 60, 0),  # watched: must always run
    KIND_OTHER: Profile(10, 800, 600, 180, False, 300, 120),
}

# Waiting to be emptied this long without a door or a tap: assume someone did.
FINISHED_KEEP_S = 12 * 3600
# Activity this soon after "done" (and before anyone opened the door) means it wasn't done.
RESUME_WINDOW_S = 20 * 60
MAX_CYCLE_S = 10 * 3600
POWER_LOST_S = 30 * 60
CYCLES_KEPT = 300
