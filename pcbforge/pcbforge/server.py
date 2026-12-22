"""Local HTTP server for the desktop UI (127.0.0.1 only)."""
from __future__ import annotations
import json
import os
import sys
import threading
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse
from . import __version__
from . import store
from . import project as P
from .catalog import KINDS
from .project import build, create, delete, designs, fabrication, summary
from .templates import TEMPLATES
from .sim import simulate


def web_dir() -> str:
    base = getattr(sys, "_MEIPASS", os.path.dirname(os.path.abspath(__file__)))
    d = os.path.join(base, "pcbforge", "web") if hasattr(sys, "_MEIPASS") else os.path.join(base, "web")
    return d


TYPES = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
         ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon"}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _send(self, code, body: bytes, ctype: str, extra=None):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def _json(self, obj, code=200):
        self._send(code, json.dumps(obj, ensure_ascii=False).encode(), "application/json; charset=utf-8")

    def do_GET(self):
        path = urlparse(self.path).path
        try:
            if path == "/api/version":
                return self._json({"version": __version__})
            if path == "/api/designs":
                return self._json([{"id": d["id"], "title": d.get("title", ""), "text": d.get("text", ""),
                                    "example": d.get("example", False), "type": d.get("type", ""),
                                    "parent": d.get("parent")} for d in designs()])
            if path == "/api/backup":
                import time as _t
                data = json.dumps(P.backup_data(), ensure_ascii=False, indent=1).encode()
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Disposition", f'attachment; filename="PCBForge_backup_{_t.strftime("%Y-%m-%d")}.json"')
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
                return
            if path == "/api/templates":
                return self._json({k: {"he": v["he"], "params": v["params"]} for k, v in TEMPLATES.items()})
            if path == "/api/settings":
                return self._json(store.public_settings())
            if path == "/api/kinds":
                return self._json(KINDS)
            if path.startswith("/api/guide/"):
                from .assembly import guide_html
                c, board, erc, drc = build(path.rsplit("/", 1)[1])
                return self._send(200, guide_html(board, None, drc).encode(), "text/html; charset=utf-8")
            if path.startswith("/api/spec/"):
                return self._json(P.spec_of(path.rsplit("/", 1)[1]))
            if path.startswith("/api/project/"):
                return self._json(summary(path.rsplit("/", 1)[1]))
            if path.startswith("/api/fab/"):
                did = path.rsplit("/", 1)[1].removesuffix(".zip")
                data = fabrication(did)
                fname = build(did)[0].name
                return self._send(200, data, "application/zip",
                                  {"Content-Disposition": f'attachment; filename="{fname}_{did}_JLCPCB.zip"'})
            if path == "/":
                path = "/index.html"
            f = os.path.normpath(os.path.join(web_dir(), path.lstrip("/")))
            if not f.startswith(web_dir()) or not os.path.isfile(f):
                return self._send(404, b"not found", "text/plain")
            with open(f, "rb") as fh:
                return self._send(200, fh.read(), TYPES.get(os.path.splitext(f)[1], "application/octet-stream"))
        except KeyError as e:
            return self._json({"error": f"לא נמצא: {e}"}, 404)

    def do_POST(self):
        path = urlparse(self.path).path
        n = int(self.headers.get("Content-Length", 0))
        body = json.loads(self.rfile.read(n) or b"{}")
        if path == "/api/design":
            try:
                return self._json(create(body.get("text", ""), body.get("template"), body.get("params"), bool(body.get("use_ai"))))
            except Exception as e:
                return self._json({"ok": False, "reason": f"שגיאה בבניית המעגל: {e}"})
        try:
            if path == "/api/photo":
                from .ai import AIError
                from .photo import analyze
                imgs = [(str(i.get("mime", "")), str(i.get("data", ""))) for i in (body.get("images") or [])]
                try:
                    return self._json(analyze(imgs, str(body.get("note", "")), store.settings()))
                except AIError as e:
                    return self._json({"ok": False, "reason": str(e)})
                except Exception as e:   # malformed AI reply
                    return self._json({"ok": False, "reason": f"תשובת ה-AI לא תקינה ({e}). נסה שוב או תמונה ברורה יותר."})
            if path == "/api/restore":
                return self._json(P.restore(body))
            if path == "/api/free":
                return self._json(P.create_free(body.get("spec") or {}, text=body.get("text", ""), source="free",
                                                parent=body.get("parent"), title=(body.get("spec") or {}).get("title")))
            if path == "/api/import":
                return self._json(P.import_kicad(str(body.get("filename", "")), str(body.get("content", ""))))
            if path.startswith("/api/review/"):
                return self._json(P.review(path.rsplit("/", 1)[1], bool(body.get("use_ai"))))
            if path.startswith("/api/apply/"):
                return self._json(P.apply_recommendations(path.rsplit("/", 1)[1], body.get("recommendations") or []))
            if path.startswith("/api/improve/"):
                return self._json(P.auto_improve(path.rsplit("/", 1)[1], bool(body.get("use_ai"))))
        except KeyError as e:
            return self._json({"ok": False, "reason": f"לא נמצא: {e}"}, 404)
        except Exception as e:
            return self._json({"ok": False, "reason": f"שגיאה: {e}"})
        if path == "/api/delete":
            delete(body.get("id", ""))
            return self._json({"ok": True})
        if path == "/api/settings":
            s = store.settings()
            for k in ("provider", "gemini_key", "claude_key", "gemini_model", "claude_model"):
                if k in body and (body[k] or not k.endswith("_key") or body.get("clear_" + k)):
                    s[k] = str(body[k]).strip()
            store.save("settings.json", s)
            return self._json(store.public_settings())
        if path.startswith("/api/simulate/"):
            did = path.rsplit("/", 1)[1]
            c, *_ = build(did)
            try:
                res = simulate(c, body.get("v_supply"), body.get("values") or {}, body.get("t_end"),
                               signal=body.get("signal"), load_ma=body.get("load_ma"))
            except Exception as e:  # numeric failure -> report, don't crash the UI
                return self._json({"ok": False, "warnings": [{"level": "danger", "msg": f"הסימולציה נכשלה: {e}"}]})
            return self._json(res)
        if path == "/api/save":
            # used by the desktop window: save the fabrication zip where the user chose
            target = body.get("path")
            if target:
                with open(target, "wb") as fh:
                    fh.write(fabrication(body.get("id", "astable555")))
                return self._json({"ok": True, "path": target})
        return self._json({"error": "bad request"}, 400)


def start(port: int = 0) -> tuple[ThreadingHTTPServer, int]:
    srv = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    return srv, srv.server_address[1]
