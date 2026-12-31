// Appliance Watch panel: every machine as itself, live; history, programmes, settings.
import { ACCENT, MACHINE_CSS, TEXTS, clock, display, dur, esc, hm, lang, LOCALES, machineSVG, minutesLeft, money, num, watchText } from "./machines.js";
import { defineSupport, defineUpdate, supportText } from "./support.js";
import { defineSuggest } from "./suggest.js";

// Programme names to pick from, per machine - only the ones that fit it.
const SUGGEST = {
  da: {
    dishwasher: ["Øko 50°", "Auto 45-65°", "Intensiv 70°", "Hurtig 45°", "Skyl", "Glas 40°", "Maskinpleje"],
    washer: ["Bomuld 40°", "Bomuld 60°", "Øko 40-60", "Kulørt 30°", "Hurtigvask 30°", "Syntetisk 40°", "Uld", "Sengetøj 60°", "Skyl og centrifugering"],
    dryer: ["Skabstørt", "Ekstra tørt", "Strygetørt", "Syntetisk", "Uld", "Opfriskning", "Tidsprogram"],
    washer_dryer: ["Vask 40°", "Vask og tør", "Bomuld 60°", "Kun tørring", "Hurtig vask og tør"], printer: ["PLA", "PETG", "ABS", "TPU", "Hurtigt print"], oven: ["Pommes frites", "Kylling", "Grøntsager", "Bagning", "Opvarmning", "Brød"], coffee: ["Kaffe", "Espresso", "Cappuccino", "Latte", "Kande"], dehumidifier: [], freezer: [],
    other: [],
  },
  en: {
    dishwasher: ["Eco 50°", "Auto 45-65°", "Intensive 70°", "Quick 45°", "Pre-rinse", "Glass 40°", "Machine care"],
    washer: ["Cotton 40°", "Cotton 60°", "Eco 40-60", "Colours 30°", "Quick 30°", "Synthetics 40°", "Wool", "Bedding 60°", "Rinse and spin"],
    dryer: ["Cupboard dry", "Extra dry", "Iron dry", "Synthetics", "Wool", "Refresh", "Timed"],
    washer_dryer: ["Wash 40°", "Wash and dry", "Cotton 60°", "Dry only", "Quick wash and dry"], printer: ["PLA", "PETG", "ABS", "TPU", "Quick print"], oven: ["Fries", "Chicken", "Vegetables", "Baking", "Reheat", "Bread"], coffee: ["Coffee", "Espresso", "Cappuccino", "Latte", "Jug"], dehumidifier: [], freezer: [],
    other: [],
  },
  de: {
    dishwasher: ["Eco 50°", "Auto 45-65°", "Intensiv 70°", "Kurz 45°", "Vorspülen", "Glas 40°", "Maschinenpflege"],
    washer: ["Baumwolle 40°", "Baumwolle 60°", "Eco 40-60", "Bunt 30°", "Kurz 30°", "Pflegeleicht 40°", "Wolle", "Bettwäsche 60°", "Spülen und Schleudern"],
    dryer: ["Schranktrocken", "Extratrocken", "Bügeltrocken", "Pflegeleicht", "Wolle", "Auffrischen", "Zeitprogramm"],
    washer_dryer: ["Waschen 40°", "Waschen und Trocknen", "Baumwolle 60°", "Nur Trocknen", "Schnell Waschen und Trocknen"], printer: ["PLA", "PETG", "ABS", "TPU", "Schnelldruck"], oven: ["Pommes", "Hähnchen", "Gemüse", "Backen", "Aufwärmen", "Brot"], coffee: ["Kaffee", "Espresso", "Cappuccino", "Latte", "Kanne"], dehumidifier: [], freezer: [],
    other: [],
  },
  sv: {
    dishwasher: ["Eco 50°", "Auto 45-65°", "Intensiv 70°", "Snabb 45°", "Försköljning", "Glas 40°", "Maskinvård"],
    washer: ["Bomull 40°", "Bomull 60°", "Eco 40-60", "Kulört 30°", "Snabbtvätt 30°", "Syntet 40°", "Ull", "Sängkläder 60°", "Skölj och centrifugering"],
    dryer: ["Skåptorrt", "Extra torrt", "Stryktorrt", "Syntet", "Ull", "Uppfräschning", "Tidsprogram"],
    washer_dryer: ["Tvätt 40°", "Tvätt och tork", "Bomull 60°", "Bara tork", "Snabb tvätt och tork"], printer: ["PLA", "PETG", "ABS", "TPU", "Snabbutskrift"], oven: ["Pommes", "Kyckling", "Grönsaker", "Bakning", "Uppvärmning", "Bröd"], coffee: ["Kaffe", "Espresso", "Cappuccino", "Latte", "Kanna"], dehumidifier: [], freezer: [],
    other: [],
  },
  nb: {
    dishwasher: ["Øko 50°", "Auto 45-65°", "Intensiv 70°", "Hurtig 45°", "Skyll", "Glass 40°", "Maskinpleie"],
    washer: ["Bomull 40°", "Bomull 60°", "Øko 40-60", "Kulørt 30°", "Hurtigvask 30°", "Syntetisk 40°", "Ull", "Sengetøy 60°", "Skyll og sentrifuge"],
    dryer: ["Skaptørt", "Ekstra tørt", "Stryketørt", "Syntetisk", "Ull", "Oppfriskning", "Tidsprogram"],
    washer_dryer: ["Vask 40°", "Vask og tørk", "Bomull 60°", "Bare tørk", "Rask vask og tørk"], printer: ["PLA", "PETG", "ABS", "TPU", "Raskt print"], oven: ["Pommes frites", "Kylling", "Grønnsaker", "Baking", "Oppvarming", "Brød"], coffee: ["Kaffe", "Espresso", "Cappuccino", "Latte", "Kanne"], dehumidifier: [], freezer: [],
    other: [],
  },
  nl: {
    dishwasher: ["Eco 50°", "Auto 45-65°", "Intensief 70°", "Snel 45°", "Voorspoelen", "Glas 40°", "Machinereiniging"],
    washer: ["Katoen 40°", "Katoen 60°", "Eco 40-60", "Bonte was 30°", "Snel 30°", "Synthetisch 40°", "Wol", "Beddengoed 60°", "Spoelen en centrifugeren"],
    dryer: ["Kastdroog", "Extra droog", "Strijkdroog", "Synthetisch", "Wol", "Opfrissen", "Tijdprogramma"],
    washer_dryer: ["Wassen 40°", "Wassen en drogen", "Katoen 60°", "Alleen drogen", "Snel wassen en drogen"], printer: ["PLA", "PETG", "ABS", "TPU", "Snelle print"], oven: ["Friet", "Kip", "Groenten", "Bakken", "Opwarmen", "Brood"], coffee: ["Koffie", "Espresso", "Cappuccino", "Latte", "Kan"], dehumidifier: [], freezer: [],
    other: [],
  },
  fr: {
    dishwasher: ["Éco 50°", "Auto 45-65°", "Intensif 70°", "Rapide 45°", "Prélavage", "Verres 40°", "Entretien machine"],
    washer: ["Coton 40°", "Coton 60°", "Éco 40-60", "Couleurs 30°", "Rapide 30°", "Synthétique 40°", "Laine", "Draps 60°", "Rinçage essorage"],
    dryer: ["Prêt à ranger", "Extra sec", "Prêt à repasser", "Synthétique", "Laine", "Rafraîchir", "Minuterie"],
    washer_dryer: ["Lavage 40°", "Lavage et séchage", "Coton 60°", "Séchage seul", "Lavage et séchage rapides"], printer: ["PLA", "PETG", "ABS", "TPU", "Impression rapide"], oven: ["Frites", "Poulet", "Légumes", "Pâtisserie", "Réchauffer", "Pain"], coffee: ["Café", "Espresso", "Cappuccino", "Latte", "Verseuse"], dehumidifier: [], freezer: [],
    other: [],
  },
};

const T = {
  en: {
    savedCheap: "saved by timing", savedOne: "saved",
    title: "Appliances", settings: "Settings", back: "Back", menu: "Menu", saved: "Saved ✓", add: "Add machine",
    found: "Found in your home", addIt: "Add", running: "running", done: "done", ready: "All ready", month: "This month",
    cycles: "cycles", sinceStart: "so far", last: "Last", soon: "any minute", min: "min", now: "now",
    today: "Today", learnHistory: "Learn from the last 10 days", learned_n: "Found {n} cycles in the history",
    k: {
      title: "Speakers", hint: "Says it out loud, so you don't need the phone. Music pauses and comes back.", which: "Speak on",
      none: "No speakers that can announce", say: "What it says - tap to switch on or off",
      kinds: { done: ["Done", "The dishwasher is done. It cost 2.10."], soon: ["Nearly done", "…is done in 10 minutes."],
        remind: ["Not emptied", "…has been waiting an hour."], dryer: ["Move to the dryer", "Move the laundry to the dryer."],
        emptied: ["Emptied", "Thank you! …is ready again."], started: ["Started", "…is done at about 22:15."] },
      quiet: "Quiet at night", quietHint: "What finishes in the night is said – and sent to the phones – in the morning instead. Alarms still go at once.", from: "From", to: "To",
      home: "Only when someone is home", homeHint: "Nobody talks to an empty house.", voice: "Voice", defaultVoice: "Standard",
      test: "Try it", playing: "Playing…", noSpeaker: "Pick a speaker first", own: "Speaker for this machine", asDefault: "As chosen under ⚙️",
    },
    isDone: "is done", isRunning: "is running", allReady: "All machines are ready", readySub: "Start one - it's watched from the first minute.",
    more: "More", close: "Close",
    which: "Which programme was it?", whichNow: "Which programme is running?", own: "Your own name…",
    newProgram: "New programme, e.g. Pre-rinse", addProgram: "Add", noPrograms: "No programmes yet.", whichHint: "Tell it once - next time it knows by itself.", other: "Other…", name: "Name",
    ok: "OK", ai: "✨ Suggest", aiExplain: "✨ Explain", programs: "Programmes", history: "History", noHistory: "No cycles yet - start the machine.",
    usual: "usually", rename: "Rename", merge: "Merge into…", forget: "Forget", del: "Delete", changeProgram: "Change programme",
    learned: "learned from", unclear: "Not learned from", reasons: { power_lost: "power reading lost", timeout: "ran too long", forced: "ended by hand", switch: "switched off" },
    resumed: "paused - learned", findings: "Worth knowing", dismiss: "OK", live: "Live", watts: "W", finishNow: "It's done",
    machine: "This machine", kind: "Machine", native: "Machine's own status", auto: "Automatic", fromMachine: "From the machine", door: "Door sensor", energy: "Energy meter", switch: "Switch", none: "None",
    s: {
      phones: "Notifications", phonesHint: "Who gets a message when a machine is done.", onlyHome: "Only those at home",
      onlyHomeHint: "Phones away from home get nothing - unless nobody is home.", start: "Also when it starts",
      remind: "Remind if not emptied", off: "Off", price: "Electricity price", priceHint: "For the price of each cycle and the cheapest time to start.", priceEP: "⚡ Energy Pilot (the full price)", extras: "On top of the spot price", extrasH: "Your price is the spot price alone – add the grid tariff and taxes so a cycle costs what it really costs.", add: "Grid tariff and taxes per kWh", vat: "VAT %", peak: "Dearer period", peakAdd: "Extra per kWh then",
      cheap: "Show a cheaper start when it saves at least", ai: "AI helper", aiHint: "Names programmes and explains odd cycles. It never measures anything.",
      dry: "Done when the drying is over", dryHint: "Off: done as soon as the work is over (it may still dry quietly).", dryOwn: "Waits for the drying to finish before saying it's done – for dishwashers that dry at the end.", on: "On",
    },
  },
  da: {
    savedCheap: "sparet på tidspunktet", savedOne: "sparede",
    title: "Maskiner", settings: "Indstillinger", back: "Tilbage", menu: "Menu", saved: "Gemt ✓", add: "Tilføj maskine",
    found: "Fundet i dit hjem", addIt: "Tilføj", running: "kører", done: "færdig", ready: "Alle er klar", month: "Denne måned",
    cycles: "vaske", sinceStart: "indtil nu", last: "Sidst", soon: "om lidt", min: "min", now: "nu",
    today: "I dag", learnHistory: "Lær fra de sidste 10 dage", learned_n: "Fandt {n} vaske i historikken",
    k: {
      title: "Højttalere", hint: "Den siger det højt, så du ikke behøver telefonen. Musikken holder pause og kommer igen.", which: "Tal i",
      none: "Ingen højttalere der kan annoncere", say: "Det den siger - tryk for at slå til og fra",
      kinds: { done: ["Færdig", "Opvaskeren er færdig. Det kostede 2,10 kr."], soon: ["Snart færdig", "…er færdig om 10 minutter."],
        remind: ["Ikke tømt", "…har ventet i en time."], dryer: ["Flyt til tørretumbler", "Flyt tøjet over i tørretumbleren."],
        emptied: ["Tømt", "Tak! …er klar igen."], started: ["Startet", "…er færdig cirka 22:15."] },
      quiet: "Stille om natten", quietHint: "Det der bliver færdigt om natten, siges – og sendes til telefonerne – om morgenen i stedet. Alarmer kommer stadig med det samme.", from: "Fra", to: "Til",
      home: "Kun når nogen er hjemme", homeHint: "Ingen grund til at tale til et tomt hus.", voice: "Stemme", defaultVoice: "Standard",
      test: "Prøv", playing: "Afspiller…", noSpeaker: "Vælg en højttaler først", own: "Højttaler til denne maskine", asDefault: "Som valgt under ⚙️",
    },
    isDone: "er færdig", isRunning: "kører", allReady: "Alle maskiner er klar", readySub: "Start en - den bliver fulgt fra første minut.",
    more: "Mere", close: "Luk",
    which: "Hvilket program var det?", whichNow: "Hvilket program kører den?", own: "Eget navn…",
    newProgram: "Nyt program, fx Skyl", addProgram: "Tilføj", noPrograms: "Ingen programmer endnu.", whichHint: "Sig det én gang - næste gang ved den det selv.", other: "Andet…", name: "Navn",
    ok: "OK", ai: "✨ Foreslå", aiExplain: "✨ Forklar", programs: "Programmer", history: "Historik", noHistory: "Ingen vaske endnu - start maskinen.",
    usual: "normalt", rename: "Omdøb", merge: "Slå sammen med…", forget: "Glem", del: "Slet", changeProgram: "Skift program",
    learned: "lært af", unclear: "Ikke lært af", reasons: { power_lost: "mistede strømmålingen", timeout: "kørte for længe", forced: "afsluttet i hånden", switch: "slukket" },
    resumed: "holdt pause - lært", findings: "Godt at vide", dismiss: "OK", live: "Live", watts: "W", finishNow: "Den er færdig",
    machine: "Denne maskine", kind: "Maskine", native: "Maskinens egen status", auto: "Automatisk", fromMachine: "Fra maskinen", door: "Dørsensor", energy: "Energimåler", switch: "Kontakt", none: "Ingen",
    s: {
      phones: "Besked", phonesHint: "Hvem der får besked, når en maskine er færdig.", onlyHome: "Kun dem der er hjemme",
      onlyHomeHint: "Telefoner ude af huset får intet - medmindre ingen er hjemme.", start: "Også når den starter",
      remind: "Påmind hvis ikke tømt", off: "Fra", price: "Elpris", priceHint: "Til prisen for hver vask og det billigste tidspunkt at starte.", priceEP: "⚡ Energipilot (den samlede pris)", extras: "Oven i spotprisen", extrasH: "Din pris er kun spotprisen – læg nettarif og afgifter oveni, så en vask koster det, den virkelig koster.", add: "Nettarif og afgifter pr. kWh", vat: "Moms %", peak: "Dyr periode", peakAdd: "Ekstra pr. kWh i perioden",
      cheap: "Vis billigere start, når den sparer mindst", ai: "AI-hjælper", aiHint: "Navngiver programmer og forklarer mærkelige vaske. Den måler aldrig noget.",
      dry: "Færdig når tørringen er slut", dryHint: "Fra: færdig så snart arbejdet er slut (den kan stadig tørre stille).", dryOwn: "Venter til tørringen er slut, før den siger færdig – til opvaskemaskiner, der tørrer til sidst.", on: "Til",
    },
  },
  de: {
    savedCheap: "gespart durch die Uhrzeit", savedOne: "gespart",
    title: "Geräte", settings: "Einstellungen", back: "Zurück", menu: "Menü", saved: "Gespeichert ✓", add: "Gerät hinzufügen",
    found: "In deinem Zuhause gefunden", addIt: "Hinzufügen", running: "läuft", done: "fertig", ready: "Alles bereit", month: "Diesen Monat",
    cycles: "Durchläufe", sinceStart: "bisher", last: "Zuletzt", soon: "gleich", min: "Min.", now: "jetzt",
    today: "Heute", learnHistory: "Aus den letzten 10 Tagen lernen", learned_n: "{n} Durchläufe im Verlauf gefunden",
    k: {
      title: "Lautsprecher", hint: "Sagt es laut, damit du nicht aufs Handy schauen musst. Die Musik pausiert und läuft danach weiter.", which: "Sprechen auf",
      none: "Keine Lautsprecher, die Durchsagen können", say: "Was gesagt wird - tippen zum Ein- und Ausschalten",
      kinds: { done: ["Fertig", "Der Geschirrspüler ist fertig. Es hat 2,10 gekostet."], soon: ["Fast fertig", "…ist in 10 Minuten fertig."],
        remind: ["Nicht ausgeräumt", "…wartet seit einer Stunde."], dryer: ["In den Trockner", "Die Wäsche in den Trockner geben."],
        emptied: ["Ausgeräumt", "Danke! …ist wieder bereit."], started: ["Gestartet", "…ist gegen 22:15 fertig."] },
      quiet: "Nachts leise", quietHint: "Was nachts fertig wird, wird stattdessen am Morgen gesagt – und ans Handy geschickt. Alarme kommen weiterhin sofort.", from: "Von", to: "Bis",
      home: "Nur wenn jemand zu Hause ist", homeHint: "Niemand redet mit einem leeren Haus.", voice: "Stimme", defaultVoice: "Standard",
      test: "Ausprobieren", playing: "Spielt…", noSpeaker: "Wähle zuerst einen Lautsprecher", own: "Lautsprecher für dieses Gerät", asDefault: "Wie unter ⚙️ gewählt",
    },
    isDone: "ist fertig", isRunning: "läuft", allReady: "Alle Geräte sind bereit", readySub: "Starte eins - es wird ab der ersten Minute beobachtet.",
    more: "Mehr", close: "Schließen",
    which: "Welches Programm war das?", whichNow: "Welches Programm läuft?", own: "Eigener Name…",
    newProgram: "Neues Programm, z. B. Vorspülen", addProgram: "Hinzufügen", noPrograms: "Noch keine Programme.", whichHint: "Sag es einmal - beim nächsten Mal weiß es das selbst.", other: "Anderes…", name: "Name",
    ok: "OK", ai: "✨ Vorschlagen", aiExplain: "✨ Erklären", programs: "Programme", history: "Verlauf", noHistory: "Noch keine Durchläufe - starte das Gerät.",
    usual: "meist", rename: "Umbenennen", merge: "Zusammenführen mit…", forget: "Vergessen", del: "Löschen", changeProgram: "Programm ändern",
    learned: "gelernt aus", unclear: "Nicht daraus gelernt", reasons: { power_lost: "Strommessung verloren", timeout: "lief zu lange", forced: "von Hand beendet", switch: "ausgeschaltet" },
    resumed: "Pause gemacht - gelernt", findings: "Gut zu wissen", dismiss: "OK", live: "Live", watts: "W", finishNow: "Es ist fertig",
    machine: "Dieses Gerät", kind: "Gerät", native: "Eigener Gerätestatus", auto: "Automatisch", fromMachine: "Vom Gerät", door: "Türsensor", energy: "Energiezähler", switch: "Schalter", none: "Keiner",
    s: {
      phones: "Benachrichtigungen", phonesHint: "Wer eine Nachricht bekommt, wenn ein Gerät fertig ist.", onlyHome: "Nur wer zu Hause ist",
      onlyHomeHint: "Handys außer Haus bekommen nichts - außer wenn niemand zu Hause ist.", start: "Auch beim Start",
      remind: "Erinnern, wenn nicht ausgeräumt", off: "Aus", price: "Strompreis", priceHint: "Für den Preis jedes Durchlaufs und die günstigste Startzeit.", priceEP: "⚡ Energy Pilot (der volle Preis)", extras: "Zusätzlich zum Spotpreis", extrasH: "Dein Preis ist nur der Spotpreis – rechne Netzentgelt und Abgaben dazu, damit ein Durchlauf kostet, was er wirklich kostet.", add: "Netzentgelt und Abgaben pro kWh", vat: "MwSt. %", peak: "Teurere Zeit", peakAdd: "Aufschlag pro kWh dann",
      cheap: "Günstigeren Start zeigen, wenn er mindestens spart", ai: "KI-Helfer", aiHint: "Benennt Programme und erklärt seltsame Durchläufe. Er misst nie etwas.",
      dry: "Fertig, wenn das Trocknen vorbei ist", dryHint: "Aus: fertig, sobald die Arbeit vorbei ist (es kann noch leise trocknen).", dryOwn: "Wartet, bis das Trocknen vorbei ist, bevor es fertig meldet – für Geschirrspüler, die am Ende trocknen.", on: "An",
    },
  },
  sv: {
    savedCheap: "sparat på tiden", savedOne: "sparade",
    title: "Maskiner", settings: "Inställningar", back: "Tillbaka", menu: "Meny", saved: "Sparat ✓", add: "Lägg till maskin",
    found: "Hittad i ditt hem", addIt: "Lägg till", running: "kör", done: "klar", ready: "Allt är klart", month: "Den här månaden",
    cycles: "körningar", sinceStart: "hittills", last: "Senast", soon: "strax", min: "min", now: "nu",
    today: "I dag", learnHistory: "Lär från de senaste 10 dagarna", learned_n: "Hittade {n} körningar i historiken",
    k: {
      title: "Högtalare", hint: "Den säger det högt, så du inte behöver telefonen. Musiken pausar och kommer tillbaka.", which: "Tala i",
      none: "Inga högtalare som kan göra utrop", say: "Vad den säger - tryck för att slå på eller av",
      kinds: { done: ["Klar", "Diskmaskinen är klar. Det kostade 2,10 kr."], soon: ["Snart klar", "…är klar om 10 minuter."],
        remind: ["Inte tömd", "…har väntat i en timme."], dryer: ["Flytta till torktumlaren", "Flytta tvätten till torktumlaren."],
        emptied: ["Tömd", "Tack! …är redo igen."], started: ["Startad", "…är klar runt 22:15."] },
      quiet: "Tyst på natten", quietHint: "Det som blir klart på natten sägs – och skickas till telefonerna – på morgonen i stället. Larm kommer ändå direkt.", from: "Från", to: "Till",
      home: "Bara när någon är hemma", homeHint: "Ingen idé att prata med ett tomt hus.", voice: "Röst", defaultVoice: "Standard",
      test: "Prova", playing: "Spelar…", noSpeaker: "Välj en högtalare först", own: "Högtalare för den här maskinen", asDefault: "Som valt under ⚙️",
    },
    isDone: "är klar", isRunning: "kör", allReady: "Alla maskiner är redo", readySub: "Starta en - den följs från första minuten.",
    more: "Mer", close: "Stäng",
    which: "Vilket program var det?", whichNow: "Vilket program kör den?", own: "Eget namn…",
    newProgram: "Nytt program, t.ex. Försköljning", addProgram: "Lägg till", noPrograms: "Inga program än.", whichHint: "Säg det en gång - nästa gång vet den själv.", other: "Annat…", name: "Namn",
    ok: "OK", ai: "✨ Föreslå", aiExplain: "✨ Förklara", programs: "Program", history: "Historik", noHistory: "Inga körningar än - starta maskinen.",
    usual: "vanligen", rename: "Byt namn", merge: "Slå ihop med…", forget: "Glöm", del: "Ta bort", changeProgram: "Byt program",
    learned: "lärt av", unclear: "Inte lärt av", reasons: { power_lost: "tappade strömmätningen", timeout: "körde för länge", forced: "avslutad för hand", switch: "avstängd" },
    resumed: "pausade - lärt", findings: "Bra att veta", dismiss: "OK", live: "Live", watts: "W", finishNow: "Den är klar",
    machine: "Den här maskinen", kind: "Maskin", native: "Maskinens egen status", auto: "Automatiskt", fromMachine: "Från maskinen", door: "Dörrsensor", energy: "Energimätare", switch: "Brytare", none: "Ingen",
    s: {
      phones: "Aviseringar", phonesHint: "Vem som får ett meddelande när en maskin är klar.", onlyHome: "Bara de som är hemma",
      onlyHomeHint: "Telefoner som är borta får inget - om inte ingen är hemma.", start: "Även när den startar",
      remind: "Påminn om den inte är tömd", off: "Av", price: "Elpris", priceHint: "För priset på varje körning och billigaste tid att starta.", priceEP: "⚡ Energy Pilot (hela priset)", extras: "Utöver spotpriset", extrasH: "Ditt pris är bara spotpriset – lägg till nätavgift och skatter så att en körning kostar vad den verkligen kostar.", add: "Nätavgift och skatter per kWh", vat: "Moms %", peak: "Dyrare period", peakAdd: "Extra per kWh då",
      cheap: "Visa billigare start när den sparar minst", ai: "AI-hjälpare", aiHint: "Namnger program och förklarar konstiga körningar. Den mäter aldrig något.",
      dry: "Klar när torkningen är slut", dryHint: "Av: klar så fort arbetet är slut (den kan fortfarande torka tyst).", dryOwn: "Väntar tills torkningen är slut innan den säger klar – för diskmaskiner som torkar på slutet.", on: "På",
    },
  },
  nb: {
    savedCheap: "spart på tidspunktet", savedOne: "sparte",
    title: "Maskiner", settings: "Innstillinger", back: "Tilbake", menu: "Meny", saved: "Lagret ✓", add: "Legg til maskin",
    found: "Funnet i hjemmet ditt", addIt: "Legg til", running: "går", done: "ferdig", ready: "Alt er klart", month: "Denne måneden",
    cycles: "vask", sinceStart: "så langt", last: "Sist", soon: "om litt", min: "min", now: "nå",
    today: "I dag", learnHistory: "Lær fra de siste 10 dagene", learned_n: "Fant {n} vask i historikken",
    k: {
      title: "Høyttalere", hint: "Den sier det høyt, så du ikke trenger telefonen. Musikken tar pause og kommer tilbake.", which: "Snakk i",
      none: "Ingen høyttalere som kan annonsere", say: "Det den sier - trykk for å slå av og på",
      kinds: { done: ["Ferdig", "Oppvaskmaskinen er ferdig. Det kostet 2,10 kr."], soon: ["Snart ferdig", "…er ferdig om 10 minutter."],
        remind: ["Ikke tømt", "…har ventet i en time."], dryer: ["Flytt til tørketrommelen", "Flytt klærne over i tørketrommelen."],
        emptied: ["Tømt", "Takk! …er klar igjen."], started: ["Startet", "…er ferdig rundt 22:15."] },
      quiet: "Stille om natten", quietHint: "Det som blir ferdig om natten, sies – og sendes til telefonene – om morgenen i stedet. Alarmer kommer fortsatt med en gang.", from: "Fra", to: "Til",
      home: "Bare når noen er hjemme", homeHint: "Ingen vits å snakke til et tomt hus.", voice: "Stemme", defaultVoice: "Standard",
      test: "Prøv", playing: "Spiller…", noSpeaker: "Velg en høyttaler først", own: "Høyttaler for denne maskinen", asDefault: "Som valgt under ⚙️",
    },
    isDone: "er ferdig", isRunning: "går", allReady: "Alle maskiner er klare", readySub: "Start en - den følges fra første minutt.",
    more: "Mer", close: "Lukk",
    which: "Hvilket program var det?", whichNow: "Hvilket program går?", own: "Eget navn…",
    newProgram: "Nytt program, f.eks. Skyll", addProgram: "Legg til", noPrograms: "Ingen programmer ennå.", whichHint: "Si det én gang - neste gang vet den det selv.", other: "Annet…", name: "Navn",
    ok: "OK", ai: "✨ Foreslå", aiExplain: "✨ Forklar", programs: "Programmer", history: "Historikk", noHistory: "Ingen vask ennå - start maskinen.",
    usual: "vanligvis", rename: "Gi nytt navn", merge: "Slå sammen med…", forget: "Glem", del: "Slett", changeProgram: "Bytt program",
    learned: "lært av", unclear: "Ikke lært av", reasons: { power_lost: "mistet strømmålingen", timeout: "gikk for lenge", forced: "avsluttet for hånd", switch: "slått av" },
    resumed: "tok pause - lært", findings: "Greit å vite", dismiss: "OK", live: "Live", watts: "W", finishNow: "Den er ferdig",
    machine: "Denne maskinen", kind: "Maskin", native: "Maskinens egen status", auto: "Automatisk", fromMachine: "Fra maskinen", door: "Dørsensor", energy: "Energimåler", switch: "Bryter", none: "Ingen",
    s: {
      phones: "Varsler", phonesHint: "Hvem som får beskjed når en maskin er ferdig.", onlyHome: "Bare de som er hjemme",
      onlyHomeHint: "Telefoner utenfor huset får ingenting - med mindre ingen er hjemme.", start: "Også når den starter",
      remind: "Påminn hvis ikke tømt", off: "Av", price: "Strømpris", priceHint: "For prisen på hver vask og det billigste tidspunktet å starte.", priceEP: "⚡ Energy Pilot (hele prisen)", extras: "I tillegg til spotprisen", extrasH: "Prisen din er bare spotprisen – legg til nettleie og avgifter, så en vask koster det den virkelig koster.", add: "Nettleie og avgifter per kWh", vat: "MVA %", peak: "Dyrere periode", peakAdd: "Ekstra per kWh da",
      cheap: "Vis billigere start når den sparer minst", ai: "AI-hjelper", aiHint: "Navngir programmer og forklarer rare vask. Den måler aldri noe.",
      dry: "Ferdig når tørkingen er over", dryHint: "Av: ferdig så snart arbeidet er over (den kan fortsatt tørke stille).", dryOwn: "Venter til tørkingen er over før den sier ferdig – for oppvaskmaskiner som tørker til slutt.", on: "På",
    },
  },
  nl: {
    savedCheap: "bespaard door het moment", savedOne: "bespaard",
    title: "Apparaten", settings: "Instellingen", back: "Terug", menu: "Menu", saved: "Opgeslagen ✓", add: "Apparaat toevoegen",
    found: "Gevonden in je huis", addIt: "Toevoegen", running: "bezig", done: "klaar", ready: "Alles klaar", month: "Deze maand",
    cycles: "keer", sinceStart: "tot nu toe", last: "Laatst", soon: "zo klaar", min: "min", now: "nu",
    today: "Vandaag", learnHistory: "Leer van de laatste 10 dagen", learned_n: "{n} keer gevonden in de geschiedenis",
    k: {
      title: "Speakers", hint: "Zegt het hardop, zodat je je telefoon niet nodig hebt. De muziek pauzeert en gaat daarna verder.", which: "Spreek op",
      none: "Geen speakers die iets kunnen omroepen", say: "Wat er gezegd wordt - tik om aan of uit te zetten",
      kinds: { done: ["Klaar", "De vaatwasser is klaar. Het kostte 2,10."], soon: ["Bijna klaar", "…is over 10 minuten klaar."],
        remind: ["Niet uitgeruimd", "…wacht al een uur."], dryer: ["Naar de droger", "Doe de was in de droger."],
        emptied: ["Uitgeruimd", "Dank je! …is weer klaar voor gebruik."], started: ["Gestart", "…is rond 22:15 klaar."] },
      quiet: "Stil 's nachts", quietHint: "Wat 's nachts klaar is, wordt in plaats daarvan 's ochtends gezegd – en naar de telefoons gestuurd. Alarmen komen nog steeds meteen.", from: "Van", to: "Tot",
      home: "Alleen als er iemand thuis is", homeHint: "Niemand praat tegen een leeg huis.", voice: "Stem", defaultVoice: "Standaard",
      test: "Probeer", playing: "Speelt af…", noSpeaker: "Kies eerst een speaker", own: "Speaker voor dit apparaat", asDefault: "Zoals gekozen bij ⚙️",
    },
    isDone: "is klaar", isRunning: "is bezig", allReady: "Alle apparaten zijn klaar", readySub: "Start er een - hij wordt vanaf de eerste minuut gevolgd.",
    more: "Meer", close: "Sluiten",
    which: "Welk programma was het?", whichNow: "Welk programma draait er?", own: "Eigen naam…",
    newProgram: "Nieuw programma, bijv. Voorspoelen", addProgram: "Toevoegen", noPrograms: "Nog geen programma's.", whichHint: "Zeg het één keer - de volgende keer weet hij het zelf.", other: "Anders…", name: "Naam",
    ok: "OK", ai: "✨ Voorstellen", aiExplain: "✨ Uitleggen", programs: "Programma's", history: "Geschiedenis", noHistory: "Nog niets gedraaid - start het apparaat.",
    usual: "meestal", rename: "Hernoemen", merge: "Samenvoegen met…", forget: "Vergeten", del: "Verwijderen", changeProgram: "Programma wijzigen",
    learned: "geleerd van", unclear: "Niet van geleerd", reasons: { power_lost: "stroommeting kwijt", timeout: "duurde te lang", forced: "met de hand beëindigd", switch: "uitgezet" },
    resumed: "pauze gehad - geleerd", findings: "Goed om te weten", dismiss: "OK", live: "Live", watts: "W", finishNow: "Hij is klaar",
    machine: "Dit apparaat", kind: "Apparaat", native: "Eigen status van het apparaat", auto: "Automatisch", fromMachine: "Van het apparaat", door: "Deursensor", energy: "Energiemeter", switch: "Schakelaar", none: "Geen",
    s: {
      phones: "Meldingen", phonesHint: "Wie een bericht krijgt als een apparaat klaar is.", onlyHome: "Alleen wie thuis is",
      onlyHomeHint: "Telefoons buitenshuis krijgen niets - tenzij er niemand thuis is.", start: "Ook bij het starten",
      remind: "Herinneren als niet uitgeruimd", off: "Uit", price: "Stroomprijs", priceHint: "Voor de prijs van elke keer en het goedkoopste moment om te starten.", priceEP: "⚡ Energy Pilot (de volle prijs)", extras: "Bovenop de spotprijs", extrasH: "Je prijs is alleen de spotprijs – tel netkosten en belastingen erbij, zodat een keer kost wat het echt kost.", add: "Netkosten en belastingen per kWh", vat: "Btw %", peak: "Duurdere periode", peakAdd: "Extra per kWh dan",
      cheap: "Goedkopere start tonen als die minstens bespaart", ai: "AI-hulp", aiHint: "Geeft programma's een naam en legt vreemde keren uit. Meet zelf nooit iets.",
      dry: "Klaar als het drogen voorbij is", dryHint: "Uit: klaar zodra het werk voorbij is (hij kan nog stil nadrogen).", dryOwn: "Wacht tot het drogen voorbij is voordat hij klaar meldt – voor vaatwassers die aan het eind drogen.", on: "Aan",
    },
  },
  fr: {
    savedCheap: "économisé grâce à l'heure", savedOne: "économisé",
    title: "Appareils", settings: "Réglages", back: "Retour", menu: "Menu", saved: "Enregistré ✓", add: "Ajouter un appareil",
    found: "Trouvé chez vous", addIt: "Ajouter", running: "en marche", done: "terminé", ready: "Tout est prêt", month: "Ce mois-ci",
    cycles: "cycles", sinceStart: "jusqu'ici", last: "Dernier", soon: "d'une minute à l'autre", min: "min", now: "maintenant",
    today: "Aujourd'hui", learnHistory: "Apprendre des 10 derniers jours", learned_n: "{n} cycles trouvés dans l'historique",
    k: {
      title: "Enceintes", hint: "Il le dit à voix haute, pas besoin du téléphone. La musique se met en pause puis reprend.", which: "Parler sur",
      none: "Aucune enceinte capable de faire des annonces", say: "Ce qu'il dit - touchez pour activer ou désactiver",
      kinds: { done: ["Terminé", "Le lave-vaisselle est terminé. Ça a coûté 2,10."], soon: ["Bientôt terminé", "…sera terminé dans 10 minutes."],
        remind: ["Pas vidé", "…attend depuis une heure."], dryer: ["Au sèche-linge", "Mettez le linge dans le sèche-linge."],
        emptied: ["Vidé", "Merci ! …est de nouveau prêt."], started: ["Démarré", "…sera terminé vers 22:15."] },
      quiet: "Silence la nuit", quietHint: "Ce qui se termine la nuit est annoncé – et envoyé aux téléphones – le matin à la place. Les alarmes partent toujours tout de suite.", from: "De", to: "À",
      home: "Seulement si quelqu'un est là", homeHint: "Inutile de parler à une maison vide.", voice: "Voix", defaultVoice: "Standard",
      test: "Essayer", playing: "Lecture…", noSpeaker: "Choisissez d'abord une enceinte", own: "Enceinte pour cet appareil", asDefault: "Comme choisi dans ⚙️",
    },
    isDone: "est terminé", isRunning: "est en marche", allReady: "Tous les appareils sont prêts", readySub: "Lancez-en un - il est suivi dès la première minute.",
    more: "Plus", close: "Fermer",
    which: "C'était quel programme ?", whichNow: "Quel programme est en cours ?", own: "Votre propre nom…",
    newProgram: "Nouveau programme, ex. Prélavage", addProgram: "Ajouter", noPrograms: "Pas encore de programmes.", whichHint: "Dites-le une fois - la prochaine fois, il le saura tout seul.", other: "Autre…", name: "Nom",
    ok: "OK", ai: "✨ Suggérer", aiExplain: "✨ Expliquer", programs: "Programmes", history: "Historique", noHistory: "Pas encore de cycles - lancez l'appareil.",
    usual: "d'habitude", rename: "Renommer", merge: "Fusionner avec…", forget: "Oublier", del: "Supprimer", changeProgram: "Changer de programme",
    learned: "appris de", unclear: "Rien appris de", reasons: { power_lost: "mesure de puissance perdue", timeout: "a duré trop longtemps", forced: "arrêté à la main", switch: "éteint" },
    resumed: "en pause - appris", findings: "Bon à savoir", dismiss: "OK", live: "En direct", watts: "W", finishNow: "C'est terminé",
    machine: "Cet appareil", kind: "Appareil", native: "État de l’appareil", auto: "Automatique", fromMachine: "De l’appareil", door: "Capteur de porte", energy: "Compteur d'énergie", switch: "Interrupteur", none: "Aucun",
    s: {
      phones: "Notifications", phonesHint: "Qui reçoit un message quand un appareil a terminé.", onlyHome: "Seulement ceux qui sont là",
      onlyHomeHint: "Les téléphones hors de la maison ne reçoivent rien - sauf si personne n'est là.", start: "Aussi au démarrage",
      remind: "Rappeler si pas vidé", off: "Désactivé", price: "Prix de l'électricité", priceHint: "Pour le prix de chaque cycle et le meilleur moment pour démarrer.", priceEP: "⚡ Energy Pilot (le prix complet)", extras: "En plus du prix spot", extrasH: "Votre prix n'est que le prix spot – ajoutez le réseau et les taxes pour qu'un cycle coûte ce qu'il coûte vraiment.", add: "Réseau et taxes par kWh", vat: "TVA %", peak: "Période plus chère", peakAdd: "Supplément par kWh alors",
      cheap: "Proposer un départ moins cher s'il économise au moins", ai: "Assistant IA", aiHint: "Nomme les programmes et explique les cycles bizarres. Il ne mesure jamais rien.",
      dry: "Terminé quand le séchage est fini", dryHint: "Désactivé : terminé dès que le travail est fini (il peut encore sécher en silence).", dryOwn: "Attend la fin du séchage avant d'annoncer la fin – pour les lave-vaisselle qui sèchent à la fin.", on: "Activé",
    },
  },
};

// Added with care, the honest finish time, the cheapest start's limits, stats and the new machines - all 7 languages.
const NO_EMPTY = new Set(["kettle", "charger"]);  // done is told, nothing to empty: ready again by itself
const PX = {
  en: { still: "Not done yet", between: "done between {a} and {b}", guess: "probably", phases: { paused: "Paused", drying: "Drying", longer: "Taking longer than usual" },
    care: "Care", careDone: "Done", careLeft: "in {n}", careNow: "due now", careTasks: { drum: "Drum clean", lint: "Lint filter and condenser", filter: "Rinse the filter", clean: "Machine clean", descale: "Descale", service: "Maintenance" },
    plan: "Cheapest start", finishBy: "Done by", any: "Any time", quietRun: "Not in the quiet hours", noCheap: "No cheaper time in the next 24 hours.", startAt: "Start {t} – save {x}",
    stats: "How much it's used", perWeek: "per week", perMonth: "per month", temps: "Wash temperatures", cold: "cold" },
  da: { still: "Ikke færdig endnu", between: "færdig mellem {a} og {b}", guess: "formentlig", phases: { paused: "Holder pause", drying: "Tørrer", longer: "Tager længere end normalt" },
    care: "Pleje", careDone: "Udført", careLeft: "om {n}", careNow: "skal gøres nu", careTasks: { drum: "Tromlerens", lint: "Fnugfilter og kondensator", filter: "Skyl filteret", clean: "Maskinrens", descale: "Afkalkning", service: "Vedligehold" },
    plan: "Billigste start", finishBy: "Færdig senest", any: "Når som helst", quietRun: "Ikke i de stille timer", noCheap: "Ingen billigere tid de næste 24 timer.", startAt: "Start {t} – spar {x}",
    stats: "Hvor meget den bruges", perWeek: "om ugen", perMonth: "om måneden", temps: "Vasketemperaturer", cold: "kold" },
  de: { still: "Noch nicht fertig", between: "fertig zwischen {a} und {b}", guess: "wohl", phases: { paused: "Macht Pause", drying: "Trocknet", longer: "Dauert länger als sonst" },
    care: "Pflege", careDone: "Erledigt", careLeft: "in {n}", careNow: "jetzt fällig", careTasks: { drum: "Trommelreinigung", lint: "Flusensieb und Kondensator", filter: "Sieb ausspülen", clean: "Maschinenreinigung", descale: "Entkalken", service: "Wartung" },
    plan: "Günstigster Start", finishBy: "Fertig bis", any: "Egal wann", quietRun: "Nicht in den Ruhestunden", noCheap: "Keine günstigere Zeit in den nächsten 24 Stunden.", startAt: "Start {t} – spart {x}",
    stats: "Wie viel es läuft", perWeek: "pro Woche", perMonth: "pro Monat", temps: "Waschtemperaturen", cold: "kalt" },
  sv: { still: "Inte klar än", between: "klar mellan {a} och {b}", guess: "troligen", phases: { paused: "Pausar", drying: "Torkar", longer: "Tar längre tid än vanligt" },
    care: "Skötsel", careDone: "Klart", careLeft: "om {n}", careNow: "dags nu", careTasks: { drum: "Trumrengöring", lint: "Luddfilter och kondensor", filter: "Skölj filtret", clean: "Maskinrengöring", descale: "Avkalkning", service: "Underhåll" },
    plan: "Billigaste start", finishBy: "Klar senast", any: "När som helst", quietRun: "Inte under de tysta timmarna", noCheap: "Ingen billigare tid de närmaste 24 timmarna.", startAt: "Starta {t} – spara {x}",
    stats: "Hur mycket den används", perWeek: "per vecka", perMonth: "per månad", temps: "Tvättemperaturer", cold: "kall" },
  nb: { still: "Ikke ferdig ennå", between: "ferdig mellom {a} og {b}", guess: "trolig", phases: { paused: "Tar pause", drying: "Tørker", longer: "Tar lengre tid enn vanlig" },
    care: "Stell", careDone: "Utført", careLeft: "om {n}", careNow: "skal gjøres nå", careTasks: { drum: "Trommelrens", lint: "Lofilter og kondensator", filter: "Skyll filteret", clean: "Maskinrens", descale: "Avkalking", service: "Vedlikehold" },
    plan: "Billigste start", finishBy: "Ferdig senest", any: "Når som helst", quietRun: "Ikke i de stille timene", noCheap: "Ingen billigere tid de neste 24 timene.", startAt: "Start {t} – spar {x}",
    stats: "Hvor mye den brukes", perWeek: "per uke", perMonth: "per måned", temps: "Vasketemperaturer", cold: "kald" },
  nl: { still: "Nog niet klaar", between: "klaar tussen {a} en {b}", guess: "waarschijnlijk", phases: { paused: "Pauzeert", drying: "Droogt", longer: "Duurt langer dan normaal" },
    care: "Onderhoud", careDone: "Gedaan", careLeft: "over {n}", careNow: "nu nodig", careTasks: { drum: "Trommelreiniging", lint: "Pluizenfilter en condensor", filter: "Filter spoelen", clean: "Machinereiniging", descale: "Ontkalken", service: "Onderhoud" },
    plan: "Goedkoopste start", finishBy: "Klaar voor", any: "Maakt niet uit", quietRun: "Niet in de stille uren", noCheap: "Geen goedkoper moment in de komende 24 uur.", startAt: "Start {t} – bespaar {x}",
    stats: "Hoeveel hij draait", perWeek: "per week", perMonth: "per maand", temps: "Wastemperaturen", cold: "koud" },
  fr: { still: "Pas encore fini", between: "fini entre {a} et {b}", guess: "probablement", phases: { paused: "En pause", drying: "Séchage", longer: "Plus long que d’habitude" },
    care: "Entretien", careDone: "Fait", careLeft: "dans {n}", careNow: "à faire", careTasks: { drum: "Nettoyage du tambour", lint: "Filtre à peluches et condenseur", filter: "Rincer le filtre", clean: "Nettoyage de la machine", descale: "Détartrage", service: "Maintenance" },
    plan: "Départ le moins cher", finishBy: "Fini avant", any: "N’importe quand", quietRun: "Pas pendant les heures calmes", noCheap: "Pas de moment moins cher dans les 24 heures.", startAt: "Départ {t} – économie {x}",
    stats: "Utilisation", perWeek: "par semaine", perMonth: "par mois", temps: "Températures de lavage", cold: "froid" },
};

class ApplianceWatchPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._view = "list";
    this._machines = [];
    this._full = {};
    this._busy = false;
  }
  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (this._sup) this._sup.hass = hass;
    if (first) this._connect();
  }
  set narrow(v) { this._narrow = v; }
  get L() { return lang(this._hass); }
  get t() { return T[this.L]; }
  get w() { return TEXTS[this.L]; }
  get px() { return PX[this.L] || PX.en; }

  async _connect() {
    this._unsub?.();
    this._unsub = null;
    clearInterval(this._timer);
    clearTimeout(this._retry);
    const gen = (this._gen = (this._gen || 0) + 1);  // a newer connect (or leaving the page) makes this one stand down
    try {
      const r = await this._ws({ type: "appliance_watch/machines" });
      if (gen !== this._gen || !this.isConnected) return;
      Object.assign(this, { _machines: r.machines, _admin: r.admin, _found: r.found, _hasPrice: r.has_price, _hasAi: r.has_ai });
      this._render();
      const unsub = await this._hass.connection.subscribeMessage((m) => this._live(m.machines), { type: "appliance_watch/subscribe" });
      if (gen !== this._gen || !this.isConnected) { unsub(); return; }  // left meanwhile: no subscription left behind
      this._unsub = unsub;
      this._timer = setInterval(() => this._view === "list" && this._patchList(), 30000);
    } catch (err) {
      // Home Assistant restarting, or the integration still starting: try again in a moment instead of hanging.
      if (gen === this._gen && this.isConnected) this._retry = setTimeout(() => this._connect(), 5000);
    }
  }
  disconnectedCallback() {
    this._gen = (this._gen || 0) + 1;
    this._unsub?.();
    this._unsub = null;
    clearInterval(this._timer);
    clearTimeout(this._retry);
    this._hass && (this._reconnect = true);
  }
  connectedCallback() {
    if (this._reconnect && this._hass) { this._reconnect = false; this._connect(); }
  }
  _ws(msg) { return this._hass.callWS(msg); }

  _live(machines) {
    const key = (m) => m.state + (m.last?.id || "") + (m.phase || "") + (m.finish_range || []).join() + (m.tentative ? "?" : "")
      + (m.care || []).length;
    const before = Object.fromEntries(this._machines.map((m) => [m.entry_id, key(m)]));
    const shape = this._shape();
    this._machines = machines;
    // Only draw the page again when something changes shape; otherwise just the numbers (no flicker, the
    // animations keep running).
    if (this._view === "list") return shape === this._shape() ? this._patchList() : this._render();
    if (this._view === "machine") {
      const m = machines.find((x) => x.entry_id === this._open);
      if (!m) return;
      if (before[m.entry_id] !== key(m)) return this._loadFull(m.entry_id);  // the phase, the range or care changed too
      if (!this.shadowRoot.activeElement) this._updateLive(m);
    }
  }
  async _loadFull(id) {
    this._full[id] = await this._ws({ type: "appliance_watch/machine", entry_id: id });
    if (this._view === "machine" && this._open === id && !this.shadowRoot.activeElement?.matches?.("input")) this._render();
  }

  _shape() {
    return this._machines.map((m) => [m.entry_id, m.name, m.kind, m.state, (m.findings || []).length, !!m.cheap,
      m.progress != null, !!m.spark].join("|")).join(";") + (this._headline().m?.entry_id || "") + this._totals().count;
  }

  _patchList() {
    const r = this.shadowRoot;
    const h = this._headline();
    const hh = r.getElementById("hh"), hs = r.getElementById("hsub");
    if (hh) hh.innerHTML = h.title;
    if (hs) hs.innerHTML = h.sub;
    if (h.m) r.querySelectorAll(".hart .aw-display").forEach((el) => (el.textContent = display(h.m)));
    const tl = r.querySelector(".tl");
    if (tl) tl.outerHTML = this._timeline();
    for (const m of this._machines) {
      const card = r.querySelector(`[data-open="${m.entry_id}"]`);
      if (!card) return this._render();
      const s = this._status(m);
      card.querySelector(".main").innerHTML = s.main;
      card.querySelector(".sub").textContent = s.sub;
      card.querySelector(".chips").innerHTML = this._chips(m);
      const bar = card.querySelector(".progress:not(.indet) span");
      if (bar) bar.style.width = `${m.progress || 0}%`;
      card.querySelectorAll(".aw-display").forEach((el) => (el.textContent = display(m)));
      const sp = card.querySelector(".spark-live");
      if (sp && m.spark) sp.innerHTML = this._chart(m.spark, m.kind, 26, true);
    }
  }

  // ---------- drawing ----------

  _render() {
    const r = this.shadowRoot;
    // Keep what the user has open or is typing when the page is drawn again.
    const open = new Set([...r.querySelectorAll("details[open][data-key]")].map((d) => d.dataset.key));
    const typed = Object.fromEntries([...r.querySelectorAll("input[data-keep]")].filter((i) => i.value).map((i) => [i.dataset.keep, i.value]));
    const focus = r.activeElement?.dataset?.keep;
    const y = window.scrollY;
    const v = this._view === "support" ? `${this._bar(supportText(this._hass, "help"), true)}<main id="support-slot"></main><main id="more-slot"></main>`
      : this._view === "settings" ? this._settingsView() : this._view === "machine" ? this._machineView() : this._listView();
    r.innerHTML = `${this._css()}<style>${MACHINE_CSS}</style>${v}<div id="sheetbox"></div><div class="toast"></div>`;
    this._sheetOpen = null;
    r.querySelectorAll("details[data-key]").forEach((d) => open.has(d.dataset.key) && (d.open = true));
    r.querySelectorAll("input[data-keep]").forEach((i) => i.dataset.keep in typed && (i.value = typed[i.dataset.keep]));
    if (focus) r.querySelector(`input[data-keep="${focus}"]`)?.focus();
    if (this._view === this._lastView) window.scrollTo(0, y);
    this._lastView = this._view;
    const slot = r.getElementById("support-slot");
    if (slot) {  // one element kept between draws, so a half-written message isn't lost
      this._sup = this._sup || document.createElement(defineSupport("appliance_watch"));
      this._sup.noKofi = true;  // on the front page instead, under the machines
      this._sup.hass = this._hass;
      slot.appendChild(this._sup);
    }
    if (this._view !== "support" && this._view !== "settings" && this._view !== "machine" && this._admin) {  // the update card on top of the list
      this._upd = this._upd || document.createElement(defineUpdate("appliance_watch"));
      this._upd.hass = this._hass;
      r.querySelector("main")?.prepend(this._upd);
    }
    // "Fits your home too" under the settings, and "From the same developer" under Help - kept between draws.
    for (const [id, mode] of [["suggest-slot", "card"], ["more-slot", "list"]]) {
      const el = r.getElementById(id);
      if (!el) continue;
      const k = `_sg_${mode}`;
      if (!this[k]) { this[k] = document.createElement(defineSuggest("appliance_watch")); this[k].setAttribute("mode", mode); }
      this[k].hass = this._hass;
      el.appendChild(this[k]);
    }
    this._wire();
    if (this._view === "list") this._countUp();
  }

  _bar(title, back) {
    const t = this.t;
    return `<div class="bar">
      ${back ? `<button class="icon" data-act="back" title="${t.back}">←</button>` : this._narrow ? `<button class="icon" data-act="menu" title="${t.menu}">☰</button>` : ""}
      <h1>${title}</h1>
      ${!back && this._admin && this._view === "list" ? `<button class="icon plus" data-act="addflow" title="${t.add}">+</button>` : ""}
      ${!back && this._admin ? `<button class="icon help" data-act="help" title="${esc(supportText(this._hass, "help"))}">🛟</button>` : ""}
      ${!back && this._admin ? `<button class="icon" data-act="settings" title="${t.settings}">⚙️</button>` : ""}
    </div>`;
  }

  _listView() {
    const t = this.t, ms = this._machines;
    const running = ms.filter((m) => m.state === "running" || m.state === "finishing").length;
    const done = ms.filter((m) => m.state === "finished").length;
    const pills = [running ? `<span class="pill">● ${running} ${t.running}</span>` : "", done ? `<span class="pill">✓ ${done} ${t.done}</span>` : ""].join("");
    const found = (this._found || []).map((f) => `<div class="found"><span class="fk">${machineSVG(f.kind, "off", { uid: "f" + f.entity_id.replace(/\W/g, "") })}</span>
      <div><b>${esc(f.name)}</b><div class="muted">${esc(f.entity_id)}</div></div><button class="primary" data-act="addflow">${t.addIt}</button></div>`).join("");
    const h = this._headline();
    return `${this._bar(t.title)}<main>
      <div class="hero ${h.m ? "has-art" : ""}" style="--a:${h.color}"><i class="blob b1"></i><i class="blob b2"></i>
        <div class="htxt"><div class="hk">${h.kicker}</div><h2 id="hh">${h.title}</h2><div class="hs" id="hsub">${h.sub}</div>
          ${this._stats()}</div>
        ${h.m ? `<div class="hart">${machineSVG(h.m.kind, h.m.state, { display: display(h.m), uid: "h" + h.m.entry_id.slice(-6) })}</div>` : ""}</div>
      ${ms.length ? this._timeline() : ""}
      ${ms.length ? `<div class="grid">${ms.map((m) => this._card(m)).join("")}</div>` : `<div class="empty">${machineSVG("washer", "off", { uid: "e" })}<p>${this.w.noMachines}</p></div>`}
      ${found ? `<section><h3>🔎 ${t.found}</h3>${found}</section>` : ""}
      ${this._admin && ms.length ? `<clahen86-kofi name="Appliance Watch" lang="${esc(this.L)}"></clahen86-kofi>` : ""}
    </main>`;
  }

  _headline() {
    const t = this.t, w = this.w, ms = this._machines;
    const d = new Date().toLocaleDateString(LOCALES[this.L], { weekday: "long", day: "numeric", month: "long" });
    const today = d.charAt(0).toUpperCase() + d.slice(1);
    const al = ms.find((m) => m.state === "alert");  // a freezer or dehumidifier in trouble comes first
    if (al) return { kicker: today, title: `⚠️ ${esc(al.name)}`, sub: w.alerts[`${al.alert}_${al.kind}`] || w.alerts[al.alert] || w.states.alert, color: "#ef4444", m: al };
    const fin = ms.find((m) => m.state === "finished");
    if (fin) return { kicker: today, title: `${esc(fin.name)} ${fin.watched ? "" : t.isDone}`, sub: fin.watched ? w.warm : NO_EMPTY.has(fin.kind) ? "" : w.waiting, color: "#22c55e", m: fin };
    const run = ms.filter((m) => m.state === "running" || m.state === "finishing")
      .sort((a, b) => (a.finish_time ? new Date(a.finish_time) : 9e15) - (b.finish_time ? new Date(b.finish_time) : 9e15))[0];
    if (run) {
      const left = minutesLeft(run.finish_time);
      return { kicker: today, title: run.finish_time ? `${esc(run.name)} ${w.doneAt} ${clock(run.finish_time)}` : `${esc(run.name)} ${t.isRunning}`,
        sub: run.finish_time ? `${left <= 1 ? t.soon : hm(left) + " " + w.left}${run.program ? " · " + esc(run.program) : ""}` : w.unknownTime, color: ACCENT[run.kind], m: run };
    }
    return { kicker: today, title: t.allReady, sub: ms.length ? t.readySub : "", color: "#6366f1" };
  }

  _totals() {
    const ms = this._machines, sum = (k) => ms.reduce((a, m) => a + ((m.month || {})[k] || 0), 0);
    const anyCost = ms.some((m) => m.month?.cost != null);
    const anySaved = ms.some((m) => m.month?.saved != null);
    return { count: sum("count"), kwh: sum("kwh"), cost: anyCost ? sum("cost") : null, saved: anySaved ? sum("saved") : null,
             currency: ms.find((m) => m.currency)?.currency };
  }

  _stats() {
    const t = this.t, x = this._totals();
    if (!x.count) return "";
    return `<div class="hstats"><div><b data-count="${x.count}" data-dec="0">${x.count}</b><span>${t.cycles}</span></div>
      <div><b data-count="${x.kwh}" data-dec="1">${num(x.kwh, this.L, 1)}</b><span>kWh</span></div>
      ${x.cost != null ? `<div><b data-count="${x.cost}" data-dec="2" data-money="${esc(x.currency || "")}">${money(x.cost, x.currency)}</b><span>${t.month.toLowerCase()}</span></div>` : ""}
      ${x.saved > 0.5 ? `<div><b data-count="${x.saved}" data-dec="2" data-money="${esc(x.currency || "")}">${money(x.saved, x.currency)}</b><span>${t.savedCheap}</span></div>` : ""}</div>`;
  }

  _countUp() {
    if (this._counted) return;
    this._counted = true;
    const els = [...this.shadowRoot.querySelectorAll("[data-count]")];
    const t0 = performance.now(), dur = 1100;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      for (const el of els) {
        const v = Number(el.dataset.count) * e, d = Number(el.dataset.dec);
        el.textContent = el.dataset.money !== undefined ? money(v, el.dataset.money) : num(v, this.L, d);
      }
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  _timeline() {
    const t = this.t, now = Date.now() / 1000;
    const day = new Date(); day.setHours(0, 0, 0, 0);
    const d0 = day.getTime() / 1000;
    const starts = this._machines.flatMap((m) => (m.today || []).map((c) => c[0]).concat(m.started ? [Date.parse(m.started) / 1000] : []));
    const first = Math.min(...starts.filter((x) => x >= d0), now - 3600);
    const from = Math.min(6, Math.floor((first - d0) / 3600)), to = 24;
    const a = d0 + from * 3600, span = (to - from) * 3600;
    const pos = (x) => `${Math.max(0, Math.min(100, ((x - a) / span) * 100)).toFixed(2)}%`;
    const width = (x, y) => `${Math.max(0.6, ((Math.min(y, a + span) - Math.max(x, a)) / span) * 100).toFixed(2)}%`;
    const rows = this._machines.map((m) => {
      const bars = (m.today || []).map((c) => `<i class="bar done" style="left:${pos(c[0])};width:${width(c[0], c[1])}"></i>`).join("");
      let live = "";
      if ((m.state === "running" || m.state === "finishing") && m.started) {
        const st = Date.parse(m.started) / 1000;
        live = `<i class="bar live" style="left:${pos(st)};width:${width(st, now)}"></i>`;
        if (m.finish_time) { const f = Date.parse(m.finish_time) / 1000; live += `<i class="bar ghost" style="left:${pos(now)};width:${width(now, f)}"></i>`; }
      }
      return `<div class="tlrow" style="--a:${ACCENT[m.kind] || ACCENT.other}"><span class="tln">${esc(m.name)}</span><div class="tltrack">${bars}${live}</div></div>`;
    }).join("");
    const hours = [];
    for (let h = from; h <= to; h += (to - from > 12 ? 6 : 3)) hours.push(`<span style="left:${(((h - from) / (to - from)) * 100).toFixed(2)}%">${String(h % 24).padStart(2, "0")}</span>`);
    return `<section class="card tl"><div class="tlhead"><h3>${t.today}</h3></div><div class="tlbody">${rows}
      <div class="tlaxis">${hours.join("")}</div><div class="tlnow" style="left:calc(106px + (100% - 106px) * ${Math.max(0, Math.min(1, (now - a) / span)).toFixed(4)})"><span>${t.now}</span></div></div></section>`;
  }

  _status(m) {
    const t = this.t, w = this.w;
    if (m.watched) return watchText(m, w);
    if (m.state === "running" || m.state === "finishing") {
      const left = minutesLeft(m.finish_time);
      const main = m.finish_time ? `${w.doneAt} <b>${clock(m.finish_time)}</b>` : w.unknownTime;
      const sub = m.finish_time ? (left <= 1 ? t.soon : `${hm(left)} ${w.left}`) : "";
      return { main, sub };
    }
    if (m.state === "finished") return { main: `${w.states.finished} <b>${clock(m.finished_at)}</b>`, sub: NO_EMPTY.has(m.kind) ? "" : w.waiting };
    const last = m.last ? `${t.last}: ${[m.last.program, dur(m.last.duration, this.L), money(m.last.cost, m.currency),
      m.last.saved > 0.05 ? `${t.savedOne} ${money(m.last.saved, m.currency)}` : ""].filter(Boolean).join(" · ")}` : "";
    return { main: w.states.off, sub: last };
  }

  _chips(m) {
    const t = this.t, w = this.w;
    const active = m.state === "running" || m.state === "finishing";
    return [
      active ? `<span class="chip prog">${esc(m.program || w.unknownTime)}</span>` : "",
      active && m.live_cost != null ? `<span class="chip">${money(m.live_cost, m.currency)} ${t.sinceStart}</span>` : "",
      active && m.power != null ? `<span class="chip">⚡ ${Math.round(m.power)} ${t.watts}</span>` : "",
      m.state === "off" && m.cheap ? `<span class="chip cheap">💡 ${w.cheap} ${clock(m.cheap.start)} · ${w.save} ${money(m.cheap.saving, m.currency)}</span>` : "",
      ...(m.findings || []).slice(-1).map((f) => `<span class="chip warn">⚠️ ${esc(f.text)}</span>`),
    ].join("");
  }

  _card(m) {
    const w = this.w, s = this._status(m);
    const active = m.state === "running" || m.state === "finishing";
    const bar = active && m.progress != null ? `<div class="progress"><span style="width:${m.progress}%"></span></div>` : active ? `<div class="progress indet"><span></span></div>` : "";
    const chips = this._chips(m);
    return `<div class="card m-${m.state}" style="--a:${ACCENT[m.kind] || ACCENT.other}" data-open="${m.entry_id}">
      <div class="art">${machineSVG(m.kind, m.state, { display: display(m), uid: m.entry_id.slice(-6) })}</div>
      <div class="info">
        <div class="top"><div class="name">${esc(m.name)}</div><span class="state">${m.watched && m.state !== "alert" ? "OK" : w.states[m.state]}</span></div>
        <div class="main">${s.main}</div><div class="sub muted">${esc(s.sub)}</div>
        ${bar}${m.spark ? `<div class="spark-live">${this._chart(m.spark, m.kind, 26, true)}</div>` : ""}<div class="chips">${chips}</div>
        ${m.state === "finished" && !m.watched && !NO_EMPTY.has(m.kind) ? `<button class="primary done" data-act="emptied" data-id="${m.entry_id}">✓ ${w.emptied}</button>` : ""}
      </div>
    </div>`;
  }

  _machineView() {
    const t = this.t, w = this.w;
    const m = this._machines.find((x) => x.entry_id === this._open);
    if (!m) { this._view = "list"; return this._listView(); }
    const f = this._full[m.entry_id];
    const s = this._status(m);
    const active = m.state === "running" || m.state === "finishing";
    const head = `<div class="detail-head s-${m.state}" style="--a:${m.state === "finished" ? "#22c55e" : ACCENT[m.kind]}"><i class="blob b1"></i><i class="blob b2"></i>
      <div class="duo"><div class="big">${machineSVG(m.kind, m.state, { display: display(m), uid: "d" + m.entry_id.slice(-6) })}</div>
        ${active ? this._ring(m) : ""}</div>
      <div class="info"><div class="state">${w.states[m.state]}</div><div class="main xl" id="main">${s.main}</div>
        <div class="sub" id="sub">${esc(s.sub)}</div>
        <div class="chips">${active ? `<span class="chip prog">${m.tentative ? this.px.guess + " " : ""}${esc(m.program || w.unknownTime)}</span>` : ""}
          ${active && m.live_cost != null ? `<span class="chip" id="cost">${money(m.live_cost, m.currency)} ${t.sinceStart}</span>` : ""}
          ${active ? `<span class="chip" id="watt">⚡ ${Math.round(m.power || 0)} ${t.watts}</span>` : ""}</div>
        ${active && (m.phase || m.finish_range || (m.native && m.finish_time)) ? `<div class="chips">${m.native && m.finish_time ? `<span class="chip">📡 ${this.t.fromMachine}</span>` : ""}${m.phase ? `<span class="chip">${esc(this.px.phases[m.phase] || m.phase)}</span>` : ""}
          ${m.finish_range ? `<span class="chip">${this.px.between.replace("{a}", clock(m.finish_range[0])).replace("{b}", clock(m.finish_range[1]))}</span>` : ""}</div>` : ""}
        <div class="actions">${m.state === "finished" && !m.watched && !NO_EMPTY.has(m.kind) ? `<button class="primary" data-act="emptied" data-id="${m.entry_id}">✓ ${w.emptied}</button>
          <button class="ghost" data-act="still" data-id="${m.entry_id}">${this.px.still}</button>` : ""}
          ${active ? `<button class="ghost" data-act="finish" data-id="${m.entry_id}">${t.finishNow}</button>` : ""}</div>
      </div></div>`;
    if (!f) return `${this._bar(esc(m.name), true)}<main>${head}<div class="empty">…</div></main>`;
    const live = active && f.live_curve?.length > 2 ? `<section class="card"><h3>${t.live}</h3>${this._chart(f.live_curve.map((x) => x * 60), m.kind, 90)}</section>` : "";
    const ask = this._ask(f, m);
    const findings = (f.findings || []).length ? `<section class="card warnbox"><h3>⚠️ ${t.findings}</h3>${f.findings.map((x, i) =>
      `<div class="row"><span>${esc(x.text)}</span>${x.cycle && this._hasAi ? `<button class="ghost sm" data-act="explain" data-cycle="${x.cycle}">${t.aiExplain}</button>` : ""}
       <button class="ghost sm" data-act="dismiss" data-i="${i}">${t.dismiss}</button></div><div class="explain" data-for="${x.cycle}"></div>`).join("")}</section>` : "";
    const month = f.month?.count ? `<div class="stats"><div><b>${f.month.count}</b><span>${t.cycles}</span></div><div><b>${num(f.month.kwh, this.L, 1)}</b><span>kWh</span></div>
      ${f.month.cost != null ? `<div><b>${money(f.month.cost, m.currency)}</b><span>${t.month.toLowerCase()}</span></div>` : ""}</div>` : "";
    return `${this._bar(esc(m.name), true)}<main>${head}${month}${live}${ask}${findings}${this._care(f, m)}${this._plan(f, m)}
      ${m.watched ? "" : this._programs(f, m) + this._history(f, m)}${this._usage(f, m)}${this._admin ? this._machineSettings({ ...m, native_options: f.native_options, native_found: f.native_found }) : ""}</main>`;
  }

  _care(f, m) {
    const x = this.px, items = f.care || [];
    if (!items.length) return "";
    return `<section class="card"><h3>🧽 ${x.care}</h3>${items.map((c) => `<div class="row"><span><b>${esc(x.careTasks[c.task] || c.task)}</b>
      <span class="muted"> · ${c.due ? `<b style="color:#ef4444">${x.careNow}</b>` : x.careLeft.replace("{n}", c.left)}</span></span>
      <button class="${c.due ? "primary" : "ghost"} sm" data-act="care" data-task="${c.task}">${x.careDone}</button></div>`).join("")}</section>`;
  }

  _plan(f, m) {
    const x = this.px;
    if (m.watched || !(f.history || []).length) return "";
    const p = m.plan || {}, c = m.cheap;
    const hours = [""].concat(Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, "0")}:00`));
    return `<section class="card"><h3>💡 ${x.plan}</h3>
      <div class="muted" style="margin-bottom:8px">${c ? x.startAt.replace("{t}", clock(c.start)).replace("{x}", money(c.saving, m.currency)) : x.noCheap}</div>
      <div class="row"><span>${x.finishBy}</span><select data-plan="finish_by">${hours.map((h) => `<option value="${h}" ${(p.finish_by || "") === h ? "selected" : ""}>${h || x.any}</option>`).join("")}</select></div>
      <div class="row"><span>${x.quietRun}</span><button class="switch ${p.quiet ? "on" : ""}" data-act="planquiet" aria-pressed="${!!p.quiet}"><span></span></button></div></section>`;
  }

  _usage(f, m) {
    const x = this.px, st = f.stats;
    if (m.watched || !st || !st.weeks.some((n) => n)) return "";
    const top = Math.max(1, ...st.weeks);
    const bars = st.weeks.map((n) => `<i style="height:${Math.round(6 + 54 * n / top)}px" title="${n}"></i>`).join("");
    const avg = st.weeks.slice(0, 7).reduce((a, b) => a + b, 0) / 7;
    const mm = st.months.filter((r) => r.n);
    const avgCost = mm.filter((r) => r.cost != null);
    const temps = st.temps ? Object.entries(st.temps).map(([k, n]) => `<span class="chip">${k === "20" ? x.cold : k + "°"} × ${n}</span>`).join("") : "";
    return `<section class="card"><h3>📊 ${x.stats}</h3>
      <div class="statbars">${bars}</div>
      <div class="stats"><div><b>${num(avg, this.L, 1)}</b><span>${x.perWeek}</span></div>
        ${mm.length ? `<div><b>${num(mm.reduce((a, r) => a + r.kwh, 0) / mm.length, this.L, 1)}</b><span>kWh ${x.perMonth}</span></div>` : ""}
        ${avgCost.length ? `<div><b>${money(avgCost.reduce((a, r) => a + r.cost, 0) / avgCost.length, m.currency)}</b><span>${x.perMonth}</span></div>` : ""}</div>
      ${temps ? `<div class="muted" style="margin-top:8px">${x.temps}</div><div class="chips">${temps}</div>` : ""}</section>`;
  }

  _ask(f, m) {
    const t = this.t, active = m.state === "running" || m.state === "finishing";
    // While it runs: which programme is running (it knows the rest sooner). After: which one it was.
    const c = active ? (f.live_id && (m.program_id == null || m.score < 1) ? { id: f.live_id, program_id: m.program_id } : null)
      : f.history?.[0] && f.history[0].by !== "user" ? f.history[0] : null;
    if (!c) return "";
    const named = f.programs.filter((p) => p.named);
    const have = new Set(named.map((p) => p.name.toLowerCase()));
    const ideas = (SUGGEST[this.L][m.kind] || []).filter((n) => !have.has(n.toLowerCase()));
    const when = active ? "" : ` (${new Date(c.start).toLocaleString(LOCALES[this.L], { weekday: "short", hour: "2-digit", minute: "2-digit" })}, ${dur(c.duration, this.L)})`;
    return `<section class="card ask"><h3>🏷️ ${active ? t.whichNow : t.which}</h3><div class="muted">${t.whichHint}${when}</div>
      <div class="chips pick">${named.map((p) => `<button class="chip btn ${p.id === c.program_id ? "on" : ""}" data-act="label" data-cycle="${c.id}" data-program="${p.id}">${esc(p.name)}</button>`).join("")}
        ${ideas.map((n) => `<button class="chip btn idea" data-act="labelname" data-cycle="${c.id}" data-name="${esc(n)}">${esc(n)}</button>`).join("")}</div>
      <div class="inline"><input id="newname" data-keep="newname" placeholder="${t.own}"><button class="primary" data-act="labelnew" data-cycle="${c.id}">${t.ok}</button>
      ${this._hasAi && c.program_id && !active ? `<button class="ghost" data-act="ainame" data-program="${c.program_id}">${t.ai}</button>` : ""}</div>
    </section>`;
  }

  _programs(f, m) {
    const t = this.t;
    const add = `<div class="inline"><input id="addprog" data-keep="addprog" placeholder="${t.newProgram}"><button class="ghost" data-act="addprog">+ ${t.addProgram}</button></div>`;
    return `<section class="card"><h3>${t.programs}</h3>${f.programs.map((p) => {
      const st = p.stats;
      const usual = st ? `${t.usual} ${dur(st.duration, this.L)} · ${num(st.wh / 1000, this.L)} kWh${st.cost != null ? " · " + money(st.cost, m.currency) : ""}` : "";
      return `<div class="prog-row"><div class="pname"><b>${esc(p.name)}</b>${p.named ? "" : ` <span class="auto">auto</span>`}
        <div class="muted">${usual}${usual ? " · " : ""}${t.learned} ${st ? st.count : 0}/${p.count}</div></div>
        <button class="dots" data-act="sheet" data-kind="prog" data-id="${p.id}" aria-label="${t.more}">⋯</button></div>`;
    }).join("") || `<div class="muted">${t.noPrograms}</div>`}${add}</section>`;
  }

  _history(f, m) {
    const t = this.t;
    const rows = (f.history || []).map((c) => {
      const when = new Date(c.start).toLocaleString(LOCALES[this.L], { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
      const flags = [c.resumed ? `<span class="tag">⏸ ${t.resumed}</span>` : "", c.clean === false ? `<span class="tag grey">${t.unclear}: ${t.reasons[c.reason] || c.reason}</span>` : ""].join("");
      return `<div class="hist"><div class="spark">${this._chart(c.curve, m.kind, 28, true)}</div>
        <div class="hmain"><b>${esc(c.program || "–")}</b>${c.temp ? ` <span class="tag">${c.temp === 20 ? this.px.cold : c.temp + "°"}</span>` : ""} <span class="muted">${when}</span><div class="muted">${dur(c.duration, this.L)} · ${num(c.kwh, this.L)} kWh${c.cost != null ? " · " + money(c.cost, m.currency) : ""} ${flags}</div></div>
        <button class="dots" data-act="sheet" data-kind="hist" data-id="${c.id}" aria-label="${t.more}">⋯</button></div><div class="explain" data-for="${c.id}"></div>`;
    }).join("");
    return `<section class="card"><h3>${t.history}</h3>${rows || `<div class="muted">${t.noHistory}</div>`}</section>`;
  }

  _machineSettings(m) {
    const t = this.t, w = this.w;
    const states = Object.values(this._hass.states);
    const opts = (filter, cur) => `<option value="">${t.none}</option>` + states.filter(filter)
      .map((s) => `<option value="${s.entity_id}" ${s.entity_id === cur ? "selected" : ""}>${esc(s.attributes.friendly_name || s.entity_id)}</option>`).join("");
    const d = m.devices || {};
    return `<section class="card"><h3>⚙️ ${t.machine}</h3>
      <label>${t.name}<input data-ms="name" value="${esc(m.name)}"></label>
      <div class="lbl">${t.kind}</div><div class="seg">${["dishwasher", "washer", "dryer", "washer_dryer", "printer", "oven", "coffee", "slowcooker", "kettle", "charger", "dehumidifier", "freezer", "pump", "spa", "aquarium", "other"].map((k) =>
        `<button class="${m.kind === k ? "on" : ""}" data-act="mskind" data-kind="${k}">${w.kinds[k]}</button>`).join("")}</div>
      ${(m.native_options || []).length ? `<label>📡 ${t.native}<select data-ms="native_device">
        <option value="" ${!m.native_device ? "selected" : ""}>${t.auto}${!m.native_device && m.native_found ? ` (${esc((m.native_options.find((o) => o.id === m.native_found) || {}).name || "")})` : ""}</option>
        <option value="none" ${m.native_device === "none" ? "selected" : ""}>${t.none}</option>
        ${m.native_options.map((o) => `<option value="${esc(o.id)}" ${o.id === m.native_device ? "selected" : ""}>${esc(o.name)}</option>`).join("")}</select></label>` : ""}
      <label>${t.door}<select data-ms="door_sensor">${opts((s) => s.entity_id.startsWith("binary_sensor.") && ["door", "opening", "window"].includes(s.attributes.device_class), d.door_sensor)}</select></label>
      <label>${t.energy}<select data-ms="energy_sensor">${opts((s) => s.entity_id.startsWith("sensor.") && s.attributes.device_class === "energy", d.energy_sensor)}</select></label>
      <label>${t.switch}<select data-ms="switch">${opts((s) => s.entity_id.startsWith("switch."), d.switch)}</select></label>
      ${m.watched ? "" : `<label>💧 ${t.s.dry}<select data-ms="finish_after_drying">
        <option value="" ${!m.finish_after_drying ? "selected" : ""}>${t.k.asDefault} (${m.finish_after_drying_all ? t.s.on : t.s.off})</option>
        ${["on", "off"].map((v) => `<option value="${v}" ${m.finish_after_drying === v ? "selected" : ""}>${t.s[v]}</option>`).join("")}</select>
        <div class="muted">${t.s.dryOwn}</div></label>`}
      <label>🔊 ${t.k.own}<select data-ms="speaker"><option value="">${t.k.asDefault}</option>${states.filter((s) => s.entity_id.startsWith("media_player.") && (s.attributes.supported_features & 512))
        .map((s) => `<option value="${s.entity_id}" ${s.entity_id === d.speaker ? "selected" : ""}>${esc(s.attributes.friendly_name || s.entity_id)}</option>`).join("")}</select></label>
      <button class="wide soft" data-act="learn">🧠 ${t.learnHistory}</button>
    </section>`;
  }

  _ring(m) {
    const r = 52, c = 2 * Math.PI * r, p = m.progress ?? 0, left = minutesLeft(m.finish_time);
    return `<div class="ring"><svg viewBox="0 0 120 120"><circle class="track" cx="60" cy="60" r="${r}"/>
      <circle class="val" id="ringval" cx="60" cy="60" r="${r}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p / 100)}"/></svg>
      <div class="rt"><b id="left">${left == null || left <= 1 ? "…" : left >= 60 ? hm(left) : left}</b><span>${left == null || left <= 1 || left >= 60 ? "" : "min"}</span></div></div>`;
  }

  _chart(values, kind, height, small = false) {
    if (!values || values.length < 2) return "";
    const max = Math.max(...values, 1), n = values.length, wdt = 300;
    const pts = values.map((v, i) => `${(i / (n - 1)) * wdt},${height - (v / max) * (height - 4) - 2}`).join(" ");
    const c = ACCENT[kind] || ACCENT.other;
    return `<svg class="chart${small ? " small" : ""}" viewBox="0 0 ${wdt} ${height}" preserveAspectRatio="none">
      <polygon points="0,${height} ${pts} ${wdt},${height}" fill="${c}" opacity=".18"/><polyline points="${pts}" fill="none" stroke="${c}" stroke-width="${small ? 1.5 : 2}" vector-effect="non-scaling-stroke"/></svg>`;
  }

  _updateLive(m) {
    const r = this.shadowRoot, s = this._status(m);
    const set = (id, html) => { const el = r.getElementById(id); if (el) el.innerHTML = html; };
    set("main", s.main);
    set("sub", esc(s.sub));
    if (m.live_cost != null) set("cost", `${money(m.live_cost, m.currency)} ${this.t.sinceStart}`);
    set("watt", `⚡ ${Math.round(m.power || 0)} ${this.t.watts}`);
    const ring = r.getElementById("ringval");
    if (ring) ring.setAttribute("stroke-dashoffset", 2 * Math.PI * 52 * (1 - (m.progress || 0) / 100));
    const left = minutesLeft(m.finish_time);
    set("left", left == null || left <= 1 ? "…" : left >= 60 ? hm(left) : String(left));
    r.querySelectorAll(".aw-display").forEach((el) => (el.textContent = display(m)));
  }

  // ---------- the sheet that slides up (menus that are always fully visible) ----------

  _openSheet(kind, id) {
    const t = this.t, f = this._full[this._open], m = this._machines.find((x) => x.entry_id === this._open);
    if (!f || !m) return;
    let title = "", body = "";
    if (kind === "prog") {
      const p = f.programs.find((x) => x.id === id);
      if (!p) return;
      title = esc(p.name);
      const others = f.programs.filter((o) => o.id !== id);
      body = `<div class="lbl">${t.rename}</div><div class="inline"><input id="sheetname" value="${esc(p.named ? p.name : "")}" placeholder="${t.name}">
          <button class="primary" data-act="rename" data-program="${id}">${t.ok}</button></div>
        ${this._hasAi ? `<button class="wide soft" data-act="ainame" data-program="${id}">${t.ai}</button>` : ""}
        ${others.length ? `<div class="lbl">${t.merge}</div><div class="chips">${others.map((o) => `<button class="chip btn" data-act="merge" data-program="${id}" data-into="${o.id}">${esc(o.name)}</button>`).join("")}</div>` : ""}
        <button class="wide danger" data-act="forget" data-program="${id}">🗑 ${t.forget}</button>`;
    } else {
      const c = f.history.find((x) => x.id === id);
      if (!c) return;
      title = `${esc(c.program || "–")} · ${new Date(c.start).toLocaleString(LOCALES[this.L], { weekday: "short", hour: "2-digit", minute: "2-digit" })}`;
      const named = f.programs.filter((p) => p.named), have = new Set(named.map((p) => p.name.toLowerCase()));
      const ideas = (SUGGEST[this.L][m.kind] || []).filter((n) => !have.has(n.toLowerCase()));
      body = `<div class="lbl">${t.changeProgram}</div><div class="chips">
          ${named.map((p) => `<button class="chip btn ${p.id === c.program_id ? "on" : ""}" data-act="label" data-cycle="${id}" data-program="${p.id}">${esc(p.name)}</button>`).join("")}
          ${ideas.map((n) => `<button class="chip btn idea" data-act="labelname" data-cycle="${id}" data-name="${esc(n)}">${esc(n)}</button>`).join("")}</div>
        ${this._hasAi ? `<button class="wide soft" data-act="explain" data-cycle="${id}">${t.aiExplain}</button><div class="explain" data-for="${id}"></div>` : ""}
        <button class="wide danger" data-act="delcycle" data-cycle="${id}">🗑 ${t.del}</button>`;
    }
    const box = this.shadowRoot.getElementById("sheetbox");
    box.innerHTML = `<div class="sheet-bg" data-act="closesheet"></div><div class="sheet" role="dialog"><div class="grab"></div>
      <div class="sheet-head"><h3>${title}</h3><button class="x" data-act="closesheet" aria-label="${t.close}">✕</button></div>${body}</div>`;
    this._sheetOpen = { kind, id };
    this._wire(box);
  }

  _closeSheet() {
    const box = this.shadowRoot.getElementById("sheetbox");
    const sheet = box?.querySelector(".sheet");
    if (!sheet) return;
    sheet.classList.add("out");
    box.querySelector(".sheet-bg").classList.add("out");
    this._sheetOpen = null;
    setTimeout(() => (box.innerHTML = ""), 220);
  }

  // ---------- settings ----------

  _settingsView() {
    const t = this.t, s = this._settings;
    if (!s) return `${this._bar(t.settings, true)}<main><div class="empty">…</div></main>`;
    const v = s.settings;
    const phone = (svc) => {
      const name = svc === "notify.persistent_notification" ? "🏠 Home Assistant"
        : svc.replace("notify.mobile_app_", "📱 ").replace("notify.", "").replace(/_/g, " ");
      return `<button class="chip btn ${v.notify.includes(svc) ? "on" : ""}" data-act="phone" data-svc="${svc}">${esc(name)}</button>`;
    };
    const toggle = (key, label, hint) => `<div class="tog"><div><div>${label}</div>${hint ? `<div class="muted">${hint}</div>` : ""}</div>
      <button class="switch ${v[key] ? "on" : ""}" data-act="toggle" data-key="${key}" aria-pressed="${!!v[key]}"><span></span></button></div>`;
    const seg = (key, items) => `<div class="seg">${items.map(([val, label]) => `<button class="${v[key] == val ? "on" : ""}" data-act="set" data-key="${key}" data-val="${val}">${label}</button>`).join("")}</div>`;
    return `${this._bar(t.settings, true)}<main class="settings">
      <section class="card"><h3>🔔 ${t.s.phones}</h3><div class="muted">${t.s.phonesHint}</div>
        <div class="chips pick">${s.notify_services.map(phone).join("")}</div>
        ${toggle("only_home", t.s.onlyHome, t.s.onlyHomeHint)}${toggle("notify_start", t.s.start)}
        <div class="lbl">${t.s.remind}</div>${seg("remind_minutes", [[0, t.s.off], [30, "30 min"], [60, dur(3600, this.L)], [120, dur(7200, this.L)]])}
      </section>
      ${this._speakSection(s, v, toggle)}
      <section class="card"><h3>⚡ ${t.s.price}</h3><div class="muted">${t.s.priceHint}</div>
        <select data-set="price_sensor"><option value="">${t.s.off}</option>${s.energy_pilot ? `<option value="energy_pilot" ${v.price_sensor === "energy_pilot" || (!v.price_sensor && s.energy_pilot) ? "selected" : ""}>${t.s.priceEP}</option>` : ""}${s.price_sensors.map((p) => `<option value="${p.entity_id}" ${p.entity_id === v.price_sensor ? "selected" : ""}>${p.forecast ? "📈 " : ""}${esc(p.name)}</option>`).join("")}</select>
        ${s.spot ? `<div class="lbl">${t.s.extras}</div><div class="muted">${t.s.extrasH}</div>
          <label>${t.s.add}<input type="number" step="0.01" data-set="price_add" value="${v.price_add ?? 0}"></label>
          <label>${t.s.vat}<input type="number" step="1" data-set="price_vat" value="${v.price_vat ?? 0}"></label>
          <div class="lbl">${t.s.peak}</div><div style="display:flex;gap:8px"><input type="time" data-set="price_peak_from" value="${esc(v.price_peak_from || "17:00")}"><input type="time" data-set="price_peak_to" value="${esc(v.price_peak_to || "21:00")}"></div>
          <label>${t.s.peakAdd}<input type="number" step="0.01" data-set="price_peak_add" value="${v.price_peak_add ?? 0}"></label>` : ""}
        <div class="lbl">${t.s.cheap}</div>${seg("cheap_saving", [[0.5, money(0.5, "kr")], [1, money(1, "kr")], [2, money(2, "kr")], [5, money(5, "kr")]])}
      </section>
      <section class="card"><h3>✨ ${t.s.ai}</h3><div class="muted">${t.s.aiHint}</div>
        <select data-set="ai_task"><option value="">${t.s.off}</option>${s.ai_tasks.map((a) => `<option value="${a}" ${a === v.ai_task ? "selected" : ""}>${esc(this._hass.states[a]?.attributes.friendly_name || a)}</option>`).join("")}</select>
      </section>
      <section class="card tight">${toggle("finish_after_drying", t.s.dry, t.s.dryHint)}</section>
      <div id="suggest-slot"></div>
    </main>`;
  }

  _speakSection(s, v, toggle) {
    const t = this.t, k = t.k, say = v.say || {};
    const tiles = [["done", "✅"], ["soon", "⏳"], ["remind", "🔔"], ["dryer", "🌀"], ["emptied", "🙏"], ["started", "▶️"]];
    return `<section class="card speak"><h3>🔊 ${k.title}</h3><div class="muted">${k.hint}</div>
      <div class="lbl">${k.which}</div>
      <div class="chips pick">${(s.speakers || []).map((p) => `<button class="chip btn ${v.speakers.includes(p.entity_id) ? "on" : ""}" data-act="speaker" data-id="${p.entity_id}">📢 ${esc(p.name)}</button>`).join("") || `<span class="muted">${k.none}</span>`}</div>
      <div class="lbl">${k.say}</div>
      <div class="saygrid">${tiles.map(([key, icon]) => `<button class="say ${say[key] ? "on" : ""}" data-act="say" data-key="${key}">
        <span class="si">${icon}</span><span class="st">${k.kinds[key][0]}</span><span class="sx">“${k.kinds[key][1]}”</span><span class="sw"><span></span></span></button>`).join("")}</div>
      ${toggle("quiet", k.quiet, k.quietHint)}
      ${v.quiet ? `<div class="times"><label>${k.from}<input type="time" data-time="quiet_from" value="${esc(v.quiet_from || "22:00")}"></label>
        <span class="arrow">→</span><label>${k.to}<input type="time" data-time="quiet_to" value="${esc(v.quiet_to || "07:00")}"></label></div>` : ""}
      ${toggle("say_only_home", k.home, k.homeHint)}
      ${(s.voices || []).length > 1 ? `<div class="lbl">${k.voice}</div><select data-set="tts"><option value="">${k.defaultVoice}</option>${s.voices.map((x) => `<option value="${x.entity_id}" ${x.entity_id === v.tts ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select>` : ""}
      <button class="wide soft" data-act="speaktest">▶ ${k.test}</button>
    </section>`;
  }

  async _save(changes) {
    Object.assign(this._settings.settings, changes);
    await this._ws({ type: "appliance_watch/save_settings", ...changes });
    if ("price_sensor" in changes || "ai_task" in changes) {
      this._hasPrice = !!this._settings.settings.price_sensor || !!this._settings.energy_pilot;
      if ("price_sensor" in changes) { this._settings = await this._ws({ type: "appliance_watch/settings" }); this._render(); }  // a spot price shows the extras
      this._hasAi = !!this._settings.settings.ai_task;
    }
    this._toast(this.t.saved);
  }

  // ---------- events ----------

  _wire(r = this.shadowRoot) {
    r.querySelectorAll("[data-open]").forEach((el) => el.addEventListener("click", (e) => {
      if (e.target.closest("button")) return;
      this._open = el.dataset.open;
      this._view = "machine";
      this._render();
      this._loadFull(this._open);
    }));
    r.querySelectorAll("[data-act]").forEach((el) => el.addEventListener("click", (e) => { e.stopPropagation(); this._act(el.dataset.act, el); }));
    r.querySelectorAll("[data-set]").forEach((el) => el.addEventListener("change", () => this._save({ [el.dataset.set]: el.value || null })));
    r.querySelectorAll("[data-time]").forEach((el) => el.addEventListener("change", () => el.value && this._save({ [el.dataset.time]: el.value })));
    r.querySelectorAll("[data-merge]").forEach((el) => el.addEventListener("change", () => el.value && this._cmd("merge_program", { program: el.dataset.merge, into: el.value })));
    r.querySelectorAll("[data-relabel]").forEach((el) => el.addEventListener("change", () => el.value && this._cmd("label", { cycle_id: el.dataset.relabel, program: el.value })));
    r.querySelectorAll("[data-plan]").forEach((el) => el.addEventListener("change", () => this._cmd("plan", { [el.dataset.plan]: el.value || "" })));
    r.querySelectorAll("[data-ms]").forEach((el) => el.addEventListener("change", () => this._cmd("machine_settings", { [el.dataset.ms]: el.value || null }, true)));
    r.querySelector("#newname")?.addEventListener("keydown", (e) => e.key === "Enter" && r.querySelector('[data-act="labelnew"]').click());
    r.querySelector("#addprog")?.addEventListener("keydown", (e) => e.key === "Enter" && r.querySelector('[data-act="addprog"]').click());
  }

  async _cmd(type, data, reload = false) {
    try {
      const res = await this._ws({ type: `appliance_watch/${type}`, entry_id: this._open, ...data });
      if (res && res.entry_id) this._full[this._open] = res;
      if (reload) setTimeout(() => this._connect(), 1500);
      this._render();
      this._toast(this.t.saved);
    } catch (err) {
      this._toast(err.message || String(err), true);
    }
  }

  async _act(act, el) {
    const r = this.shadowRoot;
    switch (act) {
      case "menu": return this.dispatchEvent(new Event("hass-toggle-menu", { bubbles: true, composed: true }));
      case "back": this._view = "list"; return this._render();
      case "help": this._view = "support"; return this._render();
      case "settings":
        this._view = "settings";
        this._render();
        this._settings = await this._ws({ type: "appliance_watch/settings" });
        return this._render();
      case "addflow":
        history.pushState(null, "", "/_my_redirect/config_flow_start?domain=appliance_watch");
        return window.dispatchEvent(new CustomEvent("location-changed"));
      case "emptied":
        await this._ws({ type: "appliance_watch/emptied", entry_id: el.dataset.id });
        return this._toast(`✓ ${this.w.emptied}`);
      case "finish": return this._cmd("finish", {});
      case "still": return this._cmd("still_running", {});
      case "care": return this._cmd("care_done", { task: el.dataset.task });
      case "planquiet": el.classList.toggle("on"); return this._cmd("plan", { quiet: el.classList.contains("on") });
      case "dismiss": return this._cmd("dismiss", { index: Number(el.dataset.i) });
      case "label": return this._cmd("label", { cycle_id: el.dataset.cycle, program: el.dataset.program });
      case "speaker": {
        const id = el.dataset.id, list = new Set(this._settings.settings.speakers || []);
        list.has(id) ? list.delete(id) : list.add(id);
        el.classList.toggle("on");
        return this._save({ speakers: [...list] });
      }
      case "say": {
        const say = { ...(this._settings.settings.say || {}) };
        say[el.dataset.key] = !say[el.dataset.key];
        el.classList.toggle("on", say[el.dataset.key]);
        return this._save({ say });
      }
      case "speaktest": {
        el.disabled = true;
        const res = await this._ws({ type: "appliance_watch/speak_test" }).catch(() => ({ said: false }));
        el.disabled = false;
        return this._toast(res.said ? `🔊 ${this.t.k.playing}` : this.t.k.noSpeaker, !res.said);
      }
      case "learn": {
        el.disabled = true;
        el.textContent = "🧠 …";
        const res = await this._ws({ type: "appliance_watch/learn_history", entry_id: this._open });
        this._full[this._open] = res;
        this._render();
        return this._toast(this.t.learned_n.replace("{n}", res.learned));
      }
      case "sheet": return this._openSheet(el.dataset.kind, el.dataset.id);
      case "closesheet": return this._closeSheet();
      case "merge": return this._cmd("merge_program", { program: el.dataset.program, into: el.dataset.into });
      case "labelname": return this._cmd("label", { cycle_id: el.dataset.cycle, name: el.dataset.name });
      case "addprog": {
        const name = r.getElementById("addprog").value.trim();
        if (name) r.getElementById("addprog").value = "";
        return name && this._cmd("add_program", { name });
      }
      case "labelnew": {
        const name = r.getElementById("newname").value.trim();
        return name && this._cmd("label", { cycle_id: el.dataset.cycle, name });
      }
      case "rename": {
        const name = (r.getElementById("sheetname") || r.querySelector(`[data-rename="${el.dataset.program}"]`)).value.trim();
        return name && this._cmd("rename_program", { program: el.dataset.program, name });
      }
      case "forget": return this._cmd("forget_program", { program: el.dataset.program });
      case "delcycle": return this._cmd("delete_cycle", { cycle_id: el.dataset.cycle });
      case "mskind": return this._cmd("machine_settings", { kind: el.dataset.kind }, true);
      case "ainame": {
        el.disabled = true;
        el.textContent = "✨ …";
        const res = await this._ws({ type: "appliance_watch/ai_name", entry_id: this._open, program: el.dataset.program });
        el.disabled = false;
        el.textContent = this.t.ai;
        const box = r.getElementById("sheetname") || r.getElementById("newname");
        if (res.name && box) { box.value = res.name; box.focus(); }
        return;
      }
      case "explain": {
        const box = r.querySelector(`#sheetbox .explain[data-for="${el.dataset.cycle}"]`) || r.querySelector(`.explain[data-for="${el.dataset.cycle}"]`);
        if (box) box.textContent = "✨ …";
        const res = await this._ws({ type: "appliance_watch/ai_explain", entry_id: this._open, cycle_id: el.dataset.cycle });
        if (box) box.textContent = res.text || "–";
        return;
      }
      case "phone": {
        const svc = el.dataset.svc, list = new Set(this._settings.settings.notify);
        list.has(svc) ? list.delete(svc) : list.add(svc);
        el.classList.toggle("on");
        return this._save({ notify: [...list] });
      }
      case "toggle": {
        const key = el.dataset.key, val = !this._settings.settings[key];
        el.classList.toggle("on", val);
        await this._save({ [key]: val });
        if (key === "quiet") this._render();
        return;
      }
      case "set": {
        el.parentElement.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b === el));
        return this._save({ [el.dataset.key]: Number(el.dataset.val) });
      }
    }
  }

  _toast(text, bad = false) {
    const el = this.shadowRoot.querySelector(".toast");
    if (!el) return;
    el.textContent = text;
    el.className = `toast show${bad ? " bad" : ""}`;
    clearTimeout(this._tt);
    this._tt = setTimeout(() => (el.className = "toast"), 1800);
  }

  _css() {
    return `<style>
      :host { display:block; min-height:100vh; background:var(--primary-background-color); color:var(--primary-text-color);
        font-family:var(--paper-font-body1_-_font-family, system-ui, sans-serif); }
      .bar { display:flex; align-items:center; gap:8px; height:56px; padding:0 12px; background:var(--app-header-background-color, var(--primary-color));
        color:var(--app-header-text-color, #fff); position:sticky; top:0; z-index:3; }
      .bar h1 { font-size:20px; font-weight:500; margin:0; flex:1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
      .icon { background:none; border:0; color:inherit; font-size:21px; cursor:pointer; padding:4px 8px; }
      main { max-width:1000px; margin:0 auto; padding:16px; box-sizing:border-box; }
      .hero { display:flex; align-items:center; justify-content:space-between; gap:12px; margin:4px 0 16px; }
      .hero h2 { margin:0; font-size:22px; display:flex; gap:8px; flex-wrap:wrap; }
      .pill { font-size:15px; padding:4px 12px; border-radius:14px; font-weight:600; }
      .pill.run { background:color-mix(in srgb, #3b82f6 18%, transparent); color:#3b82f6; }
      .pill.ok { background:color-mix(in srgb, #22c55e 18%, transparent); color:#16a34a; }
      .muted { color:var(--secondary-text-color); font-size:13px; }
      .grid { display:grid; gap:16px; grid-template-columns:repeat(auto-fill, minmax(300px, 1fr)); }
      .card { background:var(--card-background-color); border-radius:20px; padding:16px; box-shadow:var(--ha-card-box-shadow, 0 2px 8px rgba(0,0,0,.08));
        position:relative; overflow:hidden; }
      section.card { margin-top:16px; } section.card h3 { margin:0 0 10px; font-size:16px; }
      .grid .card { display:flex; gap:14px; align-items:center; cursor:pointer; transition:transform .15s, box-shadow .15s; animation:in .3s ease both; }
      .grid .card:hover { transform:translateY(-2px); box-shadow:0 8px 24px rgba(0,0,0,.12); }
      .grid .card::before { content:""; position:absolute; inset:0; background:radial-gradient(120% 90% at 0% 0%, color-mix(in srgb, var(--a) 22%, transparent), transparent 60%); opacity:.0; transition:opacity .4s; pointer-events:none; }
      .card.m-running::before, .card.m-finishing::before { opacity:1; }
      .card.m-finished::before { opacity:1; background:radial-gradient(120% 90% at 0% 0%, rgba(34,197,94,.22), transparent 60%); }
      @keyframes in { from { opacity:0; transform:translateY(6px); } }
      .art { width:112px; height:137px; flex:none; position:relative; }
      .info { flex:1; min-width:0; position:relative; }
      .top { display:flex; align-items:center; gap:8px; }
      .name { font-weight:700; font-size:17px; flex:1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
      .state { font-size:12px; font-weight:600; text-transform:uppercase; letter-spacing:.05em; color:var(--a); }
      .m-finished .state { color:#16a34a; } .m-off .state { color:var(--secondary-text-color); }
      .main { font-size:20px; margin-top:4px; } .main b { font-weight:800; } .main.xl { font-size:28px; }
      .sub { margin-top:2px; min-height:16px; }
      .progress { height:8px; border-radius:6px; background:color-mix(in srgb, var(--a) 15%, transparent); margin:10px 0 4px; overflow:hidden; }
      .progress span { display:block; height:100%; border-radius:6px; background:linear-gradient(90deg, color-mix(in srgb, var(--a) 70%, #fff), var(--a));
        transition:width 1s ease; position:relative; overflow:hidden; }
      .progress span::after { content:""; position:absolute; inset:0; background:linear-gradient(90deg, transparent, rgba(255,255,255,.5), transparent); animation:shine 2s infinite; }
      .progress.indet span { width:30%; animation:indet 1.6s ease-in-out infinite; }
      @keyframes shine { from { transform:translateX(-100%); } to { transform:translateX(100%); } }
      @keyframes indet { 0% { margin-left:-30%; } 100% { margin-left:100%; } }
      .chips { display:flex; flex-wrap:wrap; gap:6px; margin-top:8px; }
      .chip { font-size:12px; padding:3px 9px; border-radius:10px; background:var(--secondary-background-color); border:0; color:inherit; font-family:inherit; }
      .chip.prog { background:color-mix(in srgb, var(--a) 16%, transparent); font-weight:600; }
      .chip.cheap { background:color-mix(in srgb, #eab308 20%, transparent); }
      .chip.warn { background:color-mix(in srgb, #f59e0b 22%, transparent); }
      .chip.btn { cursor:pointer; font-size:14px; padding:7px 14px; border-radius:16px; border:1px solid var(--divider-color); background:transparent; }
      .chip.btn.idea { border-style:dashed; color:var(--secondary-text-color); }
      .chip.btn.on { background:var(--primary-color); color:var(--text-primary-color, #fff); border-color:var(--primary-color); }
      button.primary, button.ghost { font:inherit; font-size:14px; border-radius:18px; padding:8px 16px; cursor:pointer; border:1px solid var(--primary-color); }
      button.primary { background:var(--primary-color); color:var(--text-primary-color, #fff); }
      button.ghost { background:transparent; color:var(--primary-color); }
      button.sm { padding:5px 12px; font-size:13px; } button.danger { color:#e5484d; border-color:#e5484d; }
      button.done { margin-top:10px; background:#22c55e; border-color:#22c55e; animation:pulse 2s infinite; }
      @keyframes pulse { 0%,100% { box-shadow:0 0 0 0 rgba(34,197,94,.5); } 50% { box-shadow:0 0 0 8px rgba(34,197,94,0); } }
      .detail-head { display:flex; gap:24px; align-items:center; background:var(--card-background-color); border-radius:24px; padding:20px;
        box-shadow:var(--ha-card-box-shadow, 0 2px 8px rgba(0,0,0,.08));
        background-image:radial-gradient(100% 120% at 0% 0%, color-mix(in srgb, var(--a) 20%, transparent), transparent 60%); }
      .detail-head .big { width:190px; height:232px; flex:none; }
      .detail-head .state { font-size:13px; }
      .actions { display:flex; gap:8px; flex-wrap:wrap; margin-top:12px; }
      .stats { display:flex; gap:12px; margin-top:16px; }
      .statbars { display:flex; align-items:flex-end; gap:6px; height:64px; } .statbars i { flex:1; border-radius:6px 6px 2px 2px; background:var(--a, #3b82f6); opacity:.75; }
      .stats div { flex:1; background:var(--card-background-color); border-radius:16px; padding:12px; text-align:center; box-shadow:var(--ha-card-box-shadow, 0 2px 8px rgba(0,0,0,.08)); }
      .stats b { display:block; font-size:22px; } .stats span { font-size:12px; color:var(--secondary-text-color); }
      .chart { width:100%; height:90px; display:block; } .chart.small { height:28px; }
      .ask { border:2px solid color-mix(in srgb, var(--primary-color) 40%, transparent); }
      .pick { margin:10px 0; }
      .inline { display:flex; gap:8px; align-items:center; margin-top:8px; flex-wrap:wrap; }
      input, select { font:inherit; font-size:15px; padding:9px 12px; border-radius:12px; border:1px solid var(--divider-color); background:var(--card-background-color);
        color:var(--primary-text-color); box-sizing:border-box; }
      .inline input { flex:1; min-width:140px; }
      label { display:flex; flex-direction:column; gap:4px; font-size:13px; color:var(--secondary-text-color); margin-top:10px; }
      label input, label select, section > select { width:100%; color:var(--primary-text-color); margin-top:6px; }
      .lbl { font-size:13px; color:var(--secondary-text-color); margin:14px 0 6px; }
      .seg { display:inline-flex; flex-wrap:wrap; background:var(--secondary-background-color); border-radius:14px; padding:3px; gap:2px; }
      .seg button { font:inherit; font-size:13px; border:0; background:transparent; color:inherit; padding:7px 12px; border-radius:11px; cursor:pointer; }
      .seg button.on { background:var(--card-background-color); box-shadow:0 1px 3px rgba(0,0,0,.15); font-weight:600; }
      .tog { display:flex; align-items:center; gap:12px; justify-content:space-between; margin-top:14px; }
      .switch { width:46px; height:28px; border-radius:14px; border:0; background:var(--disabled-color, #bbb); position:relative; cursor:pointer; flex:none; transition:.2s; }
      .switch span { position:absolute; top:3px; left:3px; width:22px; height:22px; border-radius:50%; background:#fff; transition:.2s; box-shadow:0 1px 3px rgba(0,0,0,.3); }
      .switch.on { background:var(--primary-color); } .switch.on span { left:21px; }
      .tight .tog { margin-top:0; }
      .prog-row, .hist { display:flex; align-items:center; gap:10px; padding:10px 0; border-top:1px solid var(--divider-color); }
      .prog-row:first-of-type, .hist:first-of-type { border-top:0; }
      .pname { flex:1; min-width:0; } .auto { font-size:11px; padding:1px 6px; border-radius:6px; background:var(--secondary-background-color); color:var(--secondary-text-color); }
      .spark { width:64px; flex:none; } .hmain { flex:1; min-width:0; }
      .tag { font-size:11px; padding:1px 6px; border-radius:6px; background:color-mix(in srgb, #3b82f6 15%, transparent); margin-left:4px; }
      .tag.grey { background:var(--secondary-background-color); }
      details.menu { position:relative; } details.menu summary { list-style:none; cursor:pointer; font-size:20px; padding:2px 8px; border-radius:10px; color:var(--secondary-text-color); }
      details.menu summary::-webkit-details-marker { display:none; }
      .pop { position:absolute; right:0; top:32px; z-index:4; background:var(--card-background-color); border-radius:14px; padding:10px; min-width:220px;
        box-shadow:0 8px 28px rgba(0,0,0,.2); display:grid; gap:8px; }
      .explain { font-size:14px; line-height:1.45; padding:0 0 0 74px; color:var(--primary-text-color); }
      .explain:empty { display:none; }
      .warnbox .row { display:flex; align-items:center; gap:8px; padding:6px 0; } .warnbox .row span { flex:1; }
      .found { display:flex; align-items:center; gap:12px; padding:10px; border-radius:14px; background:var(--card-background-color); margin-top:8px; }
      .found .fk { width:44px; height:54px; } .found > div { flex:1; }
      section > h3 { font-size:15px; margin:24px 0 4px; }
      .empty { text-align:center; padding:40px 16px; color:var(--secondary-text-color); } .empty .aw-machine { width:120px; height:146px; margin:0 auto; }
      .toast { position:fixed; left:50%; bottom:24px; transform:translate(-50%, 80px); background:#323232; color:#fff; padding:10px 18px;
        border-radius:12px; font-size:14px; opacity:0; transition:.25s; z-index:9; max-width:90vw; }
      .toast.show { transform:translate(-50%, 0); opacity:1; } .toast.bad { background:#e5484d; }

      /* ---------- front page: art in the banner, month, timeline ---------- */
      .hero.has-art { padding-right:150px; min-height:150px; }
      .hart { position:absolute; right:14px; bottom:-14px; width:128px; height:156px; filter:drop-shadow(0 18px 22px rgba(0,0,0,.35)); animation:bob 5s ease-in-out infinite; }
      @keyframes bob { 50% { transform:translateY(-5px); } }
      .hstats { display:flex; gap:18px; margin-top:14px; flex-wrap:wrap; }
      .hstats div { display:flex; flex-direction:column; } .hstats b { font-size:22px; font-weight:800; letter-spacing:-.02em; font-variant-numeric:tabular-nums; }
      .hstats span { font-size:12px; opacity:.85; }
      .icon.plus { font-size:28px; font-weight:300; line-height:1; }
      .tl { margin:0 0 18px; padding:16px 16px 12px; }
      .tlhead h3 { margin:0 0 10px; }
      .tlbody { position:relative; padding-bottom:20px; }
      .tlrow { display:flex; align-items:center; gap:10px; height:26px; }
      .tln { width:96px; flex:none; font-size:12px; color:var(--secondary-text-color); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
      .tltrack { position:relative; flex:1; height:12px; border-radius:6px; background:var(--secondary-background-color); }
      .tltrack .bar { position:absolute; top:0; height:100%; border-radius:6px; }
      .bar.done { background:var(--a); opacity:.85; }
      .bar.live { background:repeating-linear-gradient(-45deg, var(--a) 0 6px, color-mix(in srgb, var(--a) 70%, #fff) 6px 12px); background-size:17px 17px;
        animation:stripes 1s linear infinite; box-shadow:0 0 10px color-mix(in srgb, var(--a) 70%, transparent); }
      @keyframes stripes { to { background-position:17px 0; } }
      .bar.ghost { border:2px dashed var(--a); box-sizing:border-box; opacity:.7; background:transparent; }
      .tlaxis { position:absolute; left:106px; right:0; bottom:0; height:16px; }
      .tlaxis span { position:absolute; transform:translateX(-50%); font-size:11px; color:var(--secondary-text-color); }
      .tlnow { position:absolute; top:-4px; bottom:16px; width:2px; background:#ef4444; border-radius:1px; box-shadow:0 0 8px #ef4444; margin-left:0; }
      .tlnow span { position:absolute; top:-14px; left:50%; transform:translateX(-50%); font-size:10px; font-weight:700; color:#ef4444; }
      .spark-live { margin-top:6px; height:26px; }

      /* ---------- speakers ---------- */
      .saygrid { display:grid; grid-template-columns:repeat(auto-fill, minmax(150px, 1fr)); gap:10px; }
      button.say { position:relative; text-align:left; font:inherit; color:inherit; cursor:pointer; border-radius:18px; padding:14px 14px 40px;
        border:2px solid var(--divider-color); background:var(--card-background-color); display:flex; flex-direction:column; gap:4px; transition:.2s; }
      button.say .si { font-size:24px; } button.say .st { font-weight:700; font-size:15px; }
      button.say .sx { font-size:12px; color:var(--secondary-text-color); line-height:1.35; }
      button.say .sw { position:absolute; left:14px; bottom:12px; width:36px; height:20px; border-radius:10px; background:var(--disabled-color, #bbb); transition:.2s; }
      button.say .sw span { position:absolute; top:2px; left:2px; width:16px; height:16px; border-radius:50%; background:#fff; transition:.2s; }
      button.say.on { border-color:var(--primary-color); background:color-mix(in srgb, var(--primary-color) 9%, var(--card-background-color));
        box-shadow:0 8px 20px -12px var(--primary-color); }
      button.say.on .sw { background:var(--primary-color); } button.say.on .sw span { left:18px; }
      .times { display:flex; align-items:flex-end; gap:12px; margin-top:10px; }
      .times label { flex:1; margin:0; } .times input { font-size:22px; font-weight:700; text-align:center; padding:12px; }
      .times .arrow { font-size:22px; color:var(--secondary-text-color); padding-bottom:14px; }
      .speak { background:linear-gradient(var(--card-background-color), var(--card-background-color)) padding-box,
        linear-gradient(135deg, #6366f1, #ec4899) border-box; border:2px solid transparent; }

      /* ---------- the WOW layer ---------- */
      @property --ang { syntax:"<angle>"; initial-value:0deg; inherits:false; }
      .hero { position:relative; overflow:hidden; border-radius:28px; padding:26px 22px; margin:4px 0 20px; color:#fff; isolation:isolate;
        background:linear-gradient(135deg, color-mix(in srgb, var(--a) 92%, #000) 0%, color-mix(in srgb, var(--a) 70%, #7c3aed) 100%);
        box-shadow:0 18px 40px -18px color-mix(in srgb, var(--a) 70%, transparent); align-items:flex-end; }
      .blob { position:absolute; border-radius:50%; filter:blur(30px); opacity:.55; z-index:-1; pointer-events:none; }
      .blob.b1 { width:220px; height:220px; background:#fff; top:-90px; right:-40px; opacity:.22; animation:float 9s ease-in-out infinite; }
      .blob.b2 { width:180px; height:180px; background:color-mix(in srgb, var(--a) 60%, #22d3ee); bottom:-80px; left:-30px; animation:float 11s ease-in-out infinite reverse; }
      @keyframes float { 0%,100% { transform:translate(0,0) scale(1); } 50% { transform:translate(-24px,18px) scale(1.15); } }
      .htxt { flex:1; min-width:0; }
      .hk { font-size:13px; opacity:.85; letter-spacing:.02em; }
      .hero h2 { font-size:28px; font-weight:800; line-height:1.15; margin:4px 0 6px; display:block; letter-spacing:-.01em; }
      .hs { font-size:15px; opacity:.92; }
      .hero .pills { display:flex; gap:8px; flex-wrap:wrap; margin-top:12px; }
      .hero .pill { background:rgba(255,255,255,.2); color:#fff; backdrop-filter:blur(6px); font-size:13px; }
      button.glass { font:inherit; font-weight:600; font-size:14px; color:#fff; background:rgba(255,255,255,.18); border:1px solid rgba(255,255,255,.4);
        border-radius:16px; padding:10px 14px; cursor:pointer; backdrop-filter:blur(8px); white-space:nowrap; align-self:flex-start; }
      .grid .card { border:2px solid transparent; border-radius:26px; padding:14px 16px 14px 10px; }
      .grid .card.m-running, .grid .card.m-finishing {
        background:linear-gradient(var(--card-background-color), var(--card-background-color)) padding-box,
          conic-gradient(from var(--ang), var(--a), color-mix(in srgb, var(--a) 10%, transparent) 25%, transparent 50%, color-mix(in srgb, var(--a) 10%, transparent) 75%, var(--a)) border-box;
        animation:in .3s ease both, orbit 3.5s linear infinite; box-shadow:0 12px 32px -14px color-mix(in srgb, var(--a) 65%, transparent); }
      @keyframes orbit { to { --ang:360deg; } }
      .grid .card.m-finished { border-color:#22c55e; animation:in .3s ease both, glowg 2.4s ease-in-out infinite; }
      .grid .card.m-alert { border-color:#ef4444; box-shadow:0 0 0 4px rgba(239,68,68,.12); }
      .grid .card.m-alert .state { background:rgba(239,68,68,.14); color:#ef4444; }
      @keyframes glowg { 0%,100% { box-shadow:0 0 0 0 rgba(34,197,94,.0), 0 10px 30px -14px rgba(34,197,94,.6); } 50% { box-shadow:0 0 0 6px rgba(34,197,94,.12), 0 10px 30px -14px rgba(34,197,94,.6); } }
      .art { width:120px; height:146px; }
      .name { font-size:18px; letter-spacing:-.01em; }
      .main { font-size:22px; letter-spacing:-.01em; }
      .state { padding:3px 9px; border-radius:10px; background:color-mix(in srgb, var(--a) 14%, transparent); }
      .m-finished .state { background:rgba(34,197,94,.15); } .m-off .state { background:var(--secondary-background-color); }
      .progress { height:10px; border-radius:8px; }
      .detail-head { position:relative; overflow:hidden; isolation:isolate; flex-direction:column; text-align:center; gap:6px; border-radius:30px; padding:22px 18px;
        color:#fff; background:linear-gradient(160deg, color-mix(in srgb, var(--a) 88%, #000), color-mix(in srgb, var(--a) 62%, #312e81));
        box-shadow:0 22px 50px -22px color-mix(in srgb, var(--a) 75%, transparent); }
      .detail-head .muted, .detail-head .sub { color:rgba(255,255,255,.88); }
      .detail-head .state { background:rgba(255,255,255,.2); color:#fff; display:inline-block; }
      .detail-head .chip { background:rgba(255,255,255,.18); color:#fff; }
      .detail-head .chip.prog { background:rgba(255,255,255,.28); }
      .duo { display:flex; align-items:center; justify-content:center; gap:22px; }
      .detail-head .big { width:150px; height:183px; filter:drop-shadow(0 18px 24px rgba(0,0,0,.35)); }
      .ring { position:relative; width:138px; height:138px; flex:none; }
      .ring svg { width:100%; height:100%; transform:rotate(-90deg); }
      .ring circle { fill:none; stroke-width:10; }
      .ring .track { stroke:rgba(255,255,255,.18); }
      .ring .val { stroke:#fff; stroke-linecap:round; transition:stroke-dashoffset 1s ease; filter:drop-shadow(0 0 6px rgba(255,255,255,.6)); }
      .rt { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; }
      .rt b { font-size:38px; font-weight:800; line-height:1; letter-spacing:-.02em; } .rt span { font-size:13px; opacity:.85; margin-top:2px; }
      .detail-head .main.xl { font-size:30px; font-weight:400; margin-top:4px; } .detail-head .chips, .detail-head .actions { justify-content:center; }
      .detail-head button.primary { background:#fff; color:color-mix(in srgb, var(--a) 80%, #000); border-color:#fff; font-weight:700; }
      .detail-head button.ghost { background:rgba(255,255,255,.14); color:#fff; border-color:rgba(255,255,255,.5); }
      section.card { border-radius:24px; padding:18px; overflow:visible; }
      section.card h3 { font-size:17px; letter-spacing:-.01em; }
      .stats div { border-radius:20px; background:linear-gradient(160deg, var(--card-background-color), color-mix(in srgb, var(--primary-color) 6%, var(--card-background-color))); }
      .stats b { font-size:24px; letter-spacing:-.02em; }
      .ask { border:0; background:linear-gradient(var(--card-background-color), var(--card-background-color)) padding-box,
        linear-gradient(135deg, var(--primary-color), #a855f7) border-box; border:2px solid transparent; }
      button.ghost { background:color-mix(in srgb, var(--primary-color) 10%, transparent); }
      .chip.btn { font-weight:500; } .chip.btn:active, button:active { transform:scale(.96); }
      .dots { width:40px; height:40px; flex:none; border-radius:14px; border:0; cursor:pointer; font-size:22px; line-height:1;
        background:var(--secondary-background-color); color:var(--primary-text-color); }
      #sheetbox { position:relative; z-index:20; }
      .sheet-bg { position:fixed; inset:0; background:rgba(0,0,0,.45); backdrop-filter:blur(3px); animation:fade .2s ease both; z-index:20; }
      .sheet { position:fixed; left:0; right:0; bottom:0; margin:0 auto; max-width:560px; z-index:21; box-sizing:border-box;
        background:var(--card-background-color); border-radius:28px 28px 0 0; padding:10px 18px calc(22px + env(safe-area-inset-bottom));
        box-shadow:0 -12px 40px rgba(0,0,0,.3); animation:up .26s cubic-bezier(.2,.9,.3,1.1) both; max-height:82vh; overflow:auto; }
      .sheet.out { animation:down .2s ease forwards; } .sheet-bg.out { animation:fade .2s ease reverse forwards; }
      @keyframes up { from { transform:translateY(100%); } } @keyframes down { to { transform:translateY(100%); } } @keyframes fade { from { opacity:0; } }
      .grab { width:42px; height:5px; border-radius:3px; background:var(--divider-color); margin:2px auto 10px; }
      .sheet-head { display:flex; align-items:center; gap:10px; } .sheet-head h3 { flex:1; margin:0; font-size:19px; }
      .x { width:36px; height:36px; border-radius:50%; border:0; background:var(--secondary-background-color); color:var(--primary-text-color); font-size:16px; cursor:pointer; }
      button.wide { display:block; width:100%; margin-top:14px; font:inherit; font-size:16px; font-weight:600; padding:14px; border-radius:16px; border:0; cursor:pointer; }
      button.wide.soft { background:color-mix(in srgb, var(--primary-color) 14%, transparent); color:var(--primary-color); }
      button.wide.danger { background:rgba(229,72,77,.12); color:#e5484d; }
      .sheet .chips .chip.btn { font-size:15px; padding:9px 15px; }
      @media (max-width:600px) { .hero h2 { font-size:24px; } .art { width:104px; height:127px; } .duo { gap:14px; }
        .detail-head .big { width:128px; height:156px; } .ring { width:120px; height:120px; } .rt b { font-size:32px; } }
      @media (max-width:600px) {
        main { padding:12px; } .grid { grid-template-columns:1fr; } .art { width:96px; height:117px; }
        .detail-head { flex-direction:column; text-align:center; gap:10px; } .detail-head .big { width:150px; height:183px; }
        .detail-head .chips, .detail-head .actions { justify-content:center; } .explain { padding-left:0; }
      }
    </style>`;
  }
}

customElements.define("appliance-watch-panel", ApplianceWatchPanel);
