"""Local HTTP server for the desktop UI (127.0.0.1 only)."""
from __future__ import annotations
import json
import os
import sys
import threading
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse
from . import __version__
from .project import EXAMPLES, build, fabrication, summary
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
                return self._json({"version": __version__, "examples": list(EXAMPLES)})
            if path.startswith("/api/project/"):
                return self._json(summary(path.rsplit("/", 1)[1]))
            if path.startswith("/api/fab/"):
                name = path.rsplit("/", 1)[1].removesuffix(".zip")
                data = fabrication(name)
                return self._send(200, data, "application/zip",
                                  {"Content-Disposition": f'attachment; filename="{name}_JLCPCB.zip"'})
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
        if path.startswith("/api/simulate/"):
            name = path.rsplit("/", 1)[1]
            c, *_ = build(name)
            try:
                res = simulate(c, body.get("v_supply"), body.get("values") or {}, float(body.get("t_end", 6.0)))
            except Exception as e:  # numeric failure -> report, don't crash the UI
                return self._json({"ok": False, "warnings": [{"level": "danger", "msg": f"הסימולציה נכשלה: {e}"}]})
            return self._json(res)
        if path == "/api/save":
            # used by the desktop window: save the fabrication zip where the user chose
            target = body.get("path")
            if target:
                with open(target, "wb") as fh:
                    fh.write(fabrication(body.get("name", "astable555")))
                return self._json({"ok": True, "path": target})
        return self._json({"error": "bad request"}, 400)


def start(port: int = 0) -> tuple[ThreadingHTTPServer, int]:
    srv = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    return srv, srv.server_address[1]
