"""Fabrication package for JLCPCB: Gerbers + drill (zip), BOM and CPL (pick-and-place) in JLCPCB's column format."""
from __future__ import annotations
import csv
import io
import json
import zipfile
from .gerber import write_gerbers
from .geometry import Board
from .rules import Rules


def bom_rows(board: Board):
    """Grouped BOM. Parts marked hand_solder are listed but excluded from the JLCPCB assembly BOM."""
    groups = {}
    for p in board.circuit.parts:
        key = (p.value, p.footprint.name, p.lcsc, p.hand_solder)
        groups.setdefault(key, []).append(p)
    rows = []
    for (value, fp, lcsc, hand), parts in groups.items():
        rows.append({"comment": value, "designators": ",".join(sorted(p.ref for p in parts)), "footprint": fp,
                     "lcsc": lcsc, "qty": len(parts), "basic": all(p.jlc_basic for p in parts), "hand_solder": hand,
                     "kind": parts[0].kind})
    rows.sort(key=lambda r: r["designators"])
    return rows


def bom_csv(board: Board) -> str:
    s = io.StringIO()
    w = csv.writer(s)
    w.writerow(["Comment", "Designator", "Footprint", "LCSC Part #"])
    for r in bom_rows(board):
        if not r["hand_solder"]:
            w.writerow([r["comment"], r["designators"], r["footprint"], r["lcsc"]])
    return s.getvalue()


def full_bom_csv(board: Board) -> str:
    s = io.StringIO()
    w = csv.writer(s)
    w.writerow(["Designator", "Qty", "Value", "Package", "LCSC Part #", "JLC library", "Assembly"])
    for r in bom_rows(board):
        w.writerow([r["designators"], r["qty"], r["comment"], r["footprint"], r["lcsc"],
                    "Basic" if r["basic"] else "Extended", "Hand solder" if r["hand_solder"] else "JLCPCB SMT"])
    return s.getvalue()


def cpl_csv(board: Board) -> str:
    s = io.StringIO()
    w = csv.writer(s)
    w.writerow(["Designator", "Mid X", "Mid Y", "Layer", "Rotation"])
    for p in board.circuit.parts:
        if p.hand_solder:
            continue
        w.writerow([p.ref, f"{p.x:.3f}mm", f"{p.y:.3f}mm", "Top", p.rot % 360])
    return s.getvalue()


README = """PCBForge fabrication package – {title}
Board: {w} x {h} mm, 2 layers, 1.6 mm FR-4, HASL, green mask, white silk.

1. gerbers_{name}.zip  -> upload at jlcpcb.com (Order now -> Add gerber file).
2. Enable "PCB Assembly", side: Top.
3. BOM_{name}_JLCPCB.csv and CPL_{name}_JLCPCB.csv -> upload in the assembly step.
4. Check every part's rotation in JLCPCB's placement preview (especially U1 pin 1 and the LED polarity).
5. Hand-solder after delivery: {hand}.
6. Verify each LCSC part number is in stock before paying.
7. ASSEMBLY_{name}.pdf: assembly drawing, parts with orientation, first power-up voltages.
   GUIDE_{name}_he.html: full step-by-step guide in Hebrew (open in a browser, prints to PDF).
8. Controller boards only: firmware/{name}/{name}.ino = Arduino Nano code (Arduino IDE -> Upload).

Design rules used: trace {tw} mm (power {pw} mm), clearance {cl} mm, via {vd}/{vh} mm.
"""


def fab_zip(board: Board, drc: dict, rules: Rules | None = None) -> bytes:
    R = rules or Rules()
    c = board.circuit
    gerbers = write_gerbers(board, R)
    gz = io.BytesIO()
    with zipfile.ZipFile(gz, "w", zipfile.ZIP_DEFLATED) as z:
        for fn, data in gerbers.items():
            z.writestr(fn, data)
    out = io.BytesIO()
    hand = ", ".join(f"{p.ref} ({p.value})" for p in c.parts if p.hand_solder) or "none"
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr(f"gerbers_{c.name}.zip", gz.getvalue())
        z.writestr(f"BOM_{c.name}_JLCPCB.csv", bom_csv(board))
        z.writestr(f"CPL_{c.name}_JLCPCB.csv", cpl_csv(board))
        z.writestr(f"BOM_{c.name}_full.csv", full_bom_csv(board))
        z.writestr("DRC_report.json", json.dumps(drc, ensure_ascii=False, indent=2))
        from .assembly import assembly_pdf, bench_data, guide_html
        bench = bench_data(c)
        z.writestr(f"ASSEMBLY_{c.name}.pdf", assembly_pdf(board, bench))
        z.writestr(f"GUIDE_{c.name}_he.html", guide_html(board, bench, drc))
        if c.logic:
            from .logic import arduino, compile_machine
            z.writestr(f"firmware/{c.name}/{c.name}.ino", arduino(compile_machine(c.logic), c.name))
        z.writestr("README.txt", README.format(title=c.name, name=c.name, w=c.board_w, h=c.board_h, hand=hand,
                                               tw=R.trace_w, pw=R.power_trace_w, cl=R.clearance,
                                               vd=R.via_dia, vh=R.via_drill))
    return out.getvalue()
