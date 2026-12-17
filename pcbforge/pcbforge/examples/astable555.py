"""Example 1: NE555 astable LED blinker, 5-12 V input, assembled by JLCPCB (SMD) + hand-soldered header."""
from ..model import Circuit, Part
from ..footprints import chip_0805, led_0805, soic8, header_1x2

# LCSC numbers are common JLCPCB parts; check stock/price in the JLCPCB parts library before ordering.

def build() -> Circuit:
    parts = [
        Part("J1", "connector", "Power 2-pin", header_1x2(), lcsc="C49257", x=4.0, y=12.0, rot=0,
             hand_solder=True, pin_names={"1": "+V", "2": "GND"}),
        Part("U1", "ne555", "NE555", soic8(), lcsc="C7593", jlc_basic=False, x=15.5, y=12.0, rot=0,
             pin_names={"1": "GND", "2": "TRIG", "3": "OUT", "4": "RESET", "5": "CV", "6": "THR", "7": "DIS", "8": "VCC"}),
        Part("R1", "resistor", "4.7k", chip_0805(), lcsc="C17673", jlc_basic=True, x=25.0, y=18.0, rot=0,
             params={"ohms": 4.7e3}),
        Part("R2", "resistor", "100k", chip_0805(), lcsc="C17407", jlc_basic=True, x=25.0, y=13.0, rot=0,
             params={"ohms": 100e3}),
        Part("C1", "capacitor", "10uF", chip_0805(), lcsc="C15850", jlc_basic=True, x=25.0, y=7.0, rot=0,
             params={"farads": 10e-6, "v_rating": 25}),
        Part("C2", "capacitor", "100nF", chip_0805(), lcsc="C49678", jlc_basic=True, x=10.0, y=19.0, rot=0,
             params={"farads": 100e-9, "v_rating": 50}),
        Part("C3", "capacitor", "10nF", chip_0805(), lcsc="C1710", jlc_basic=True, x=15.5, y=5.0, rot=0,
             params={"farads": 10e-9, "v_rating": 50}),
        Part("R3", "resistor", "680", chip_0805(), lcsc="C17798", jlc_basic=True, x=10.0, y=5.0, rot=90,
             params={"ohms": 680}),
        Part("D1", "led", "Red LED", led_0805(), lcsc="C84256", jlc_basic=True, x=5.5, y=4.5, rot=0,
             params={"vf": 2.0, "imax": 0.02}),
    ]
    nets = {
        "VCC": [("J1", "1"), ("U1", "8"), ("U1", "4"), ("R1", "1"), ("C2", "1")],
        "GND": [("J1", "2"), ("U1", "1"), ("C1", "2"), ("C2", "2"), ("C3", "2"), ("D1", "1")],
        "DIS": [("U1", "7"), ("R1", "2"), ("R2", "1")],
        "THR": [("U1", "6"), ("U1", "2"), ("R2", "2"), ("C1", "1")],
        "CV":  [("U1", "5"), ("C3", "1")],
        "OUT": [("U1", "3"), ("R3", "2")],
        "LED": [("R3", "1"), ("D1", "2")],
    }
    return Circuit(
        name="astable555",
        title_he="מהבהב לד עם NE555",
        description_he="מתנד אסטבילי: הלד מהבהב בערך 0.7 פעמים בשנייה. הזנה 5–12V דרך מחבר J1.",
        board_w=30.0, board_h=23.0, parts=parts, nets=nets,
        supply={"connector": "J1", "pos": "1", "neg": "2", "default_v": 9.0, "min_v": 4.5, "max_v": 12.0},
        schematic_svg=SCHEMATIC, silk_title="555 BLINK",
        lab=LAB,
    )


LAB = {
    "t_end": 6.0,
    "editable": [["R1", "ohms"], ["R2", "ohms"], ["C1", "farads"], ["R3", "ohms"]],
    "probes": [
        {"id": "OUT", "type": "v", "net": "OUT", "label": "OUT – יציאת 555 (פין 3)", "on": True},
        {"id": "THR", "type": "v", "net": "THR", "label": "קבל תזמון C1 (פין 6/2)", "on": True},
        {"id": "VCC", "type": "v", "net": "VCC", "label": "מתח הזנה"},
        {"id": "I_D1", "type": "i_led", "ref": "D1", "label": "זרם הלד D1"},
        {"id": "I_SUP", "type": "i_sup", "label": "זרם מהספק"},
    ],
    "freq": {"probe": "OUT", "r1": "R1", "r2": "R2", "c": "C1"},
}

# Hand-drawn schematic for this example (auto-drawn schematics are a later phase).
SCHEMATIC = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 420" font-family="Consolas,monospace" font-size="13">
<style>.w{stroke:#1d3557;stroke-width:2;fill:none}.d{fill:#1d3557}.t{fill:#1d3557}.n{fill:#c1121f;font-size:12px}.b{fill:#fff;stroke:#1d3557;stroke-width:2}</style>
<path class="w" d="M40 50 H700"/><text x="44" y="42" class="n">VCC  +5…12V</text>
<path class="w" d="M40 380 H700"/><text x="44" y="400" class="n">GND</text>
<rect x="50" y="160" width="30" height="110" class="b"/><text x="22" y="220" class="t">J1</text>
<text x="58" y="190" class="t">+</text><text x="58" y="250" class="t">−</text>
<path class="w" d="M80 185 H100 V50 M80 245 H100 V380"/>
<path class="w" d="M150 50 V205 M135 205 H165 M135 215 H165 M150 215 V380"/><text x="170" y="214" class="t">C2 100nF</text>
<path class="w" d="M250 50 V80 M250 130 V185 M250 235 V320 M235 320 H265 M235 330 H265 M250 330 V380"/>
<rect x="242" y="80" width="16" height="50" class="b"/><text x="266" y="110" class="t">R1 4.7k</text>
<rect x="242" y="185" width="16" height="50" class="b"/><text x="266" y="214" class="t">R2 100k</text>
<text x="272" y="334" class="t">C1 10µF</text>
<path class="w" d="M250 165 H330 M250 265 H310 M310 245 V285 M310 245 H330 M310 285 H330"/>
<text x="272" y="160" class="n">DIS</text><text x="262" y="260" class="n">THR</text>
<rect x="330" y="110" width="170" height="220" class="b"/>
<text x="415" y="215" class="t" font-size="18" text-anchor="middle">NE555</text><text x="415" y="238" class="t" text-anchor="middle">U1</text>
<text x="338" y="134" class="t">8 VCC</text><text x="492" y="134" class="t" text-anchor="end">RST 4</text>
<text x="338" y="169" class="t">7 DIS</text><text x="338" y="249" class="t">6 THR</text><text x="338" y="289" class="t">2 TRIG</text>
<text x="492" y="184" class="t" text-anchor="end">OUT 3</text><text x="492" y="294" class="t" text-anchor="end">CV 5</text>
<text x="415" y="322" class="t" text-anchor="middle">1 GND</text>
<path class="w" d="M370 110 V50 M460 110 V50 M415 330 V380"/>
<path class="w" d="M500 180 H620 V200 M620 250 V275 M620 300 V380"/><text x="520" y="175" class="n">OUT</text>
<rect x="612" y="200" width="16" height="50" class="b"/><text x="636" y="230" class="t">R3 680</text>
<path class="d" d="M606 275 H634 L620 300 Z"/><path class="w" d="M606 300 H634"/>
<path class="w" d="M640 282 l14 -10 M640 294 l14 -10"/><text x="660" y="300" class="t">D1 LED</text>
<path class="w" d="M500 290 H540 V320 M525 320 H555 M525 330 H555 M540 330 V380"/><text x="505" y="285" class="n">CV</text>
<text x="550" y="352" class="t">C3 10nF</text>
<g class="d"><circle cx="100" cy="50" r="4"/><circle cx="150" cy="50" r="4"/><circle cx="250" cy="50" r="4"/><circle cx="370" cy="50" r="4"/><circle cx="460" cy="50" r="4"/>
<circle cx="100" cy="380" r="4"/><circle cx="150" cy="380" r="4"/><circle cx="250" cy="380" r="4"/><circle cx="415" cy="380" r="4"/><circle cx="540" cy="380" r="4"/><circle cx="620" cy="380" r="4"/>
<circle cx="250" cy="165" r="4"/><circle cx="250" cy="265" r="4"/><circle cx="310" cy="265" r="4"/></g>
</svg>"""
