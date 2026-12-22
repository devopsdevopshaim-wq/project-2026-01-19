"""Desktop entry point: starts the local engine and opens the PCBForge window
(native window via pywebview/WebView2 on Windows; falls back to the default browser)."""
import os
import sys
import time
import webbrowser

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pcbforge.server import start  # noqa: E402
from pcbforge.project import build  # noqa: E402


class Api:
    """Exposed to the page as window.pywebview.api"""
    def save_fab(self, did="astable555"):
        import webview
        from pcbforge.project import build, fabrication
        name = f"{build(did)[0].name}_{did}"
        win = webview.windows[0]
        res = win.create_file_dialog(webview.SAVE_DIALOG, save_filename=f"{name}_JLCPCB.zip",
                                     file_types=("ZIP (*.zip)",))
        if not res:
            return {"ok": False}
        path = res if isinstance(res, str) else res[0]
        with open(path, "wb") as fh:
            fh.write(fabrication(did))
        return {"ok": True, "path": path}


    def save_backup(self):
        import json
        import webview
        from pcbforge.project import backup_data
        win = webview.windows[0]
        res = win.create_file_dialog(webview.SAVE_DIALOG, save_filename=f"PCBForge_backup_{time.strftime('%Y-%m-%d')}.json",
                                     file_types=("JSON (*.json)",))
        if not res:
            return {"ok": False}
        path = res if isinstance(res, str) else res[0]
        data = backup_data()
        with open(path, "w", encoding="utf-8") as fh:
            json.dump(data, fh, ensure_ascii=False, indent=1)
        return {"ok": True, "path": path, "count": len(data["designs"])}


def main():
    srv, port = start(int(os.environ.get("PCBFORGE_PORT", "0")))
    url = f"http://127.0.0.1:{port}/"
    build("astable555")  # warm the router so the first screen is instant
    if "--browser" not in sys.argv:
        try:
            import webview
            webview.create_window("PCBForge – מכרטוט לכרטיס מודפס", url, width=1400, height=900, min_size=(1100, 700),
                                  js_api=Api())
            webview.start()
            return
        except Exception as e:  # no WebView2 / pywebview -> browser
            print("native window unavailable, using browser:", e)
    print("PCBForge running at", url)
    webbrowser.open(url)
    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        srv.shutdown()


if __name__ == "__main__":
    main()
