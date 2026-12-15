#!/usr/bin/env python3
"""Compare two Graphify graph.json files and record what changed.

Usage: graph_changes.py OLD_GRAPH NEW_GRAPH COMMIT_SHA COMMIT_TITLE

Appends one entry to graphify-out/changes.json (newest first, last 100 kept)
and rewrites graphify-out/changes.html, a self-contained Hebrew page.
Prints a one-line summary. Exit 0 always: a missing old graph counts as "first build".
"""
import html
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

OUT = Path("graphify-out")
KEEP = 100


def load(path):
    try:
        return json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {"nodes": [], "links": []}


def edges_of(g):
    out = set()
    for e in g.get("links") or g.get("edges") or []:
        a, b = e.get("source"), e.get("target")
        if isinstance(a, dict):
            a = a.get("id")
        if isinstance(b, dict):
            b = b.get("id")
        out.add((a, b, e.get("relation", "")))
    return out


def diff(old, new):
    on = {n["id"]: n for n in old.get("nodes", [])}
    nn = {n["id"]: n for n in new.get("nodes", [])}
    oe, ne = edges_of(old), edges_of(new)

    def node_row(n):
        return {"label": n.get("label", n["id"]), "file": n.get("source_file") or "",
                "community": n.get("community_name") or ""}

    added = [node_row(nn[i]) for i in sorted(nn.keys() - on.keys())]
    removed = [node_row(on[i]) for i in sorted(on.keys() - nn.keys())]
    moved = []
    for i in sorted(nn.keys() & on.keys()):
        a, b = on[i].get("community_name"), nn[i].get("community_name")
        if a and b and a != b:
            moved.append({"label": nn[i].get("label", i), "from": a, "to": b})
    files_old = {n.get("source_file") for n in on.values()} - {None, ""}
    files_new = {n.get("source_file") for n in nn.values()} - {None, ""}
    touched = sorted({r["file"] for r in added + removed if r["file"]})
    return {
        "nodes_before": len(on), "nodes_after": len(nn),
        "edges_before": len(oe), "edges_after": len(ne),
        "edges_added": len(ne - oe), "edges_removed": len(oe - ne),
        "nodes_added": added[:200], "nodes_removed": removed[:200], "moved": moved[:200],
        "nodes_added_count": len(added), "nodes_removed_count": len(removed), "moved_count": len(moved),
        "files_added": sorted(files_new - files_old), "files_removed": sorted(files_old - files_new),
        "files_touched": touched[:100],
    }


def render(history):
    e = html.escape
    rows = []
    for h in history:
        d = h["diff"]
        parts = [f'<li class="add">+{d["nodes_added_count"]} צמתים</li>',
                 f'<li class="del">−{d["nodes_removed_count"]} צמתים</li>',
                 f'<li class="add">+{d["edges_added"]} קשרים</li>',
                 f'<li class="del">−{d["edges_removed"]} קשרים</li>']
        if d["moved_count"]:
            parts.append(f'<li class="mv">{d["moved_count"]} עברו קבוצה</li>')
        det = []
        for title, key, cls in (("קבצים חדשים", "files_added", "add"), ("קבצים שנמחקו", "files_removed", "del"),
                                ("קבצים שהשתנו", "files_touched", "mv")):
            if d[key]:
                det.append(f'<h4>{title}</h4><ul class="{cls}">' + "".join(f"<li><code>{e(f)}</code></li>" for f in d[key]) + "</ul>")
        for title, key, cls in (("צמתים חדשים", "nodes_added", "add"), ("צמתים שנמחקו", "nodes_removed", "del")):
            if d[key]:
                det.append(f'<h4>{title}</h4><ul class="{cls}">' + "".join(
                    f'<li><b>{e(n["label"])}</b> <small>{e(n["file"])}{" · " + e(n["community"]) if n["community"] else ""}</small></li>'
                    for n in d[key][:60]) + ("<li>…</li>" if len(d[key]) > 60 else "") + "</ul>")
        if d["moved"]:
            det.append('<h4>עברו קבוצה</h4><ul class="mv">' + "".join(
                f'<li><b>{e(m["label"])}</b>: {e(m["from"])} ← {e(m["to"])}</li>' for m in d["moved"][:60]) + "</ul>")
        sha = e(h["sha"][:7])
        rows.append(f'''<article><header><time>{e(h["date"])}</time> <code>{sha}</code> {e(h["title"])}</header>
<ul class="sum">{"".join(parts)}</ul><p class="tot">{d["nodes_after"]} צמתים · {d["edges_after"]} קשרים</p>
{"<details><summary>פירוט</summary>" + "".join(det) + "</details>" if det else ""}</article>''')
    body = "\n".join(rows) or "<p>עוד אין שינויים. הרשומה הראשונה תופיע אחרי הדחיפה הבאה ל-main.</p>"
    return f'''<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>שינויים במפת הקוד</title>
<style>
body{{font-family:system-ui,'Segoe UI',Arial,sans-serif;margin:0;background:#f6f7f9;color:#1b1f24}}
main{{max-width:900px;margin:0 auto;padding:24px 16px}}h1{{margin:0 0 4px}}
.top a{{margin-inline-end:16px}}article{{background:#fff;border:1px solid #dde1e6;border-radius:10px;padding:14px 16px;margin:14px 0}}
header{{font-weight:600}}time{{color:#57606a;font-weight:400}}code{{direction:ltr;unicode-bidi:embed;background:#eef1f4;padding:1px 5px;border-radius:4px}}
.sum{{display:flex;flex-wrap:wrap;gap:8px;list-style:none;padding:0;margin:10px 0 4px}}.sum li{{padding:3px 10px;border-radius:999px;font-size:.9rem}}
.add{{color:#116329}}.sum .add{{background:#dafbe1}}.del{{color:#a40e26}}.sum .del{{background:#ffebe9}}.mv{{color:#7d4e00}}.sum .mv{{background:#fff8c5}}
.tot{{color:#57606a;margin:0;font-size:.9rem}}h4{{margin:12px 0 4px}}small{{color:#57606a}}details summary{{cursor:pointer;margin-top:8px}}
</style></head><body><main>
<h1>שינויים במפת הקוד</h1>
<p class="top"><a href="graph.html">המפה האינטראקטיבית</a><a href="GRAPH_REPORT.md">הדוח</a></p>
<p>כל דחיפה ל-main מעדכנת את המפה. כאן רואים מה נוסף, מה נמחק ומה עבר קבוצה, מהחדש לישן.</p>
{body}
</main></body></html>
'''


def main():
    old_p, new_p, sha, title = sys.argv[1:5]
    old, new = load(old_p), load(new_p)
    d = diff(old, new)
    hist_p = OUT / "changes.json"
    try:
        history = json.loads(hist_p.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        history = []
    changed = d["nodes_added_count"] or d["nodes_removed_count"] or d["edges_added"] or d["edges_removed"] or d["moved_count"]
    if changed:
        date = datetime.now(timezone.utc).astimezone().strftime("%Y-%m-%d %H:%M")
        history.insert(0, {"sha": sha, "title": title, "date": date, "diff": d})
        history = history[:KEEP]
        hist_p.write_text(json.dumps(history, ensure_ascii=False, indent=1), encoding="utf-8")
    (OUT / "changes.html").write_text(render(history), encoding="utf-8")
    print(f'nodes +{d["nodes_added_count"]} -{d["nodes_removed_count"]}, edges +{d["edges_added"]} -{d["edges_removed"]}, moved {d["moved_count"]}'
          + ("" if changed else " (no change recorded)"))


if __name__ == "__main__":
    main()
