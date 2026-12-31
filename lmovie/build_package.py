"""Builds the single download: the Lmovie editor + the illustration studio + the skills installer.

usage: python build_package.py EDITOR_DIR OUTPUT_ZIP [PAGE_DIR]
PAGE_DIR also gets the files of the web page (index.html and app/), whose download button builds the same zip.
EDITOR_DIR holds the editor's own files (index.html, server.py, install.bat, fonts, mp, b3d ...). They are not in this repository.
Every change to an editor file is an exact replacement; the build stops if the editor changed and a replacement no longer fits.
"""
import shutil
import sys
import tempfile
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
VERSION = "2026.12.31.2"

SERVER = [
    ("import cutout  # noqa: E402\n", "import cutout  # noqa: E402\nimport illus  # noqa: E402\n"),
    ('''    # ---------------- GET ----------------
    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        path = u.path
''', '''    def own_page(self):
        """Only this computer's own editor window may use the server, not other web sites open in the browser."""
        ok = (f"127.0.0.1:{PORT}", f"localhost:{PORT}")
        origin = self.headers.get("Origin")
        return self.headers.get("Host") in ok and (not origin or origin.split("://")[-1] in ok)

    # ---------------- illustration studio ----------------
    def g_illus(self, path, q):
        if path == "/api/illus/items":
            return self.reply(200, {"items": illus.items()})
        if path == "/api/illus/scene":
            scene = illus.scene(q.get("id", ""))
            return self.reply(200, scene) if scene else self.reply(404, {"error": "not found"})
        f = illus.media(q.get("file", "")) if path == "/api/illus/file" else None
        if not f:
            return self.reply(404, {"error": "not found"})
        self.reply(200, f.read_bytes(), {".mp4": "video/mp4", ".png": "image/png"}.get(f.suffix, "application/octet-stream"))

    def p_illus_open(self, q):
        self.reply(200, {"url": illus.open_studio()})

    def p_illus_make(self, q):
        self.reply(200, {"id": illus.make(self.json_body())})

    def p_illus_run(self, q):
        illus.run(self.json_body().get("id", ""))
        self.reply(200, {"ok": True})

    # ---------------- GET ----------------
    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        path = u.path
        if not self.own_page():
            return self.reply(403, {"error": "local only"})
        if path.startswith("/api/illus/"):
            return self.g_illus(path, dict(urllib.parse.parse_qsl(u.query)))
'''),
    ('''        q = dict(urllib.parse.parse_qsl(u.query))
        try:
            fn = {
''', '''        q = dict(urllib.parse.parse_qsl(u.query))
        if not self.own_page():
            self.close_connection = True
            return self.reply(403, {"error": "local only"})
        try:
            fn = {
                "/api/illus/open": self.p_illus_open, "/api/illus/make": self.p_illus_make, "/api/illus/run": self.p_illus_run,
'''),
    ('or localai.STATE["busy"] or cutout', 'or localai.STATE["busy"] or illus.busy() or cutout'),
]
AIVID = [
    ("import localai", "import illus\nimport localai"),
    ('''                         prompt=build_prompt(job.get("preset"), text, bool(job.get("img2"))))
''', '''                         prompt=build_prompt(job.get("preset"), text, bool(job.get("img2"))))
    if illus.needs_illustration(j):
        j["prompt"] = illus.animation_prompt(j["prompt"].replace(KEEP, ""))
'''),
    ('''            out = outdir / f"AI-{time''', '''            illus.prepare(j)
            out = outdir / f"AI-{time'''),
    ('''            j["state"], j["error"] = "error", str(e) or e.__class__.__name__
''', '''            j["state"], j["error"] = "error", illus.message(e)
'''),
]
STUDIO_JS = r"""
/* ---------- illustration studio: photos become illustrated characters, and the results go to the timeline ---------- */
function illusUI(){
  if($('#illb'))return;
  $('#newp').insertAdjacentHTML('beforebegin','<button id="illb">🎨 סטודיו איורים</button>');
  document.body.insertAdjacentHTML('beforeend',`<div class="modal" id="illm"><div class="card" style="width:min(1240px,100%);height:min(900px,calc(100vh - 32px));max-height:none;display:flex;flex-direction:column;gap:10px;padding:14px">
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><h3 style="margin:0;flex:1">🎨 סטודיו איורים</h3><button class="pri" id="illadd">הוסף לטיימליין</button><button id="illx">סגור</button></div>
    <iframe id="illf" title="סטודיו איורים" style="flex:1;width:100%;border:0;border-radius:10px;background:#16171b"></iframe></div></div>`);
  const done=new Set();
  $('#illb').onclick=async()=>{try{const j=await (await post('/api/illus/open','{}',{'Content-Type':'application/json'})).json();modal('#illm',true);if(!$('#illf').src)$('#illf').src=j.url}catch(e){toast(e.message)}};
  $('#illx').onclick=()=>modal('#illm',false);
  $('#illadd').onclick=async()=>{const b=$('#illadd');b.disabled=true;let n=0;try{
    const {items}=await (await fetch('/api/illus/items',{cache:'no-store'})).json();
    for(const it of items){if(done.has(it.file))continue;const r=await fetch('/api/illus/file?file='+encodeURIComponent(it.file));if(!r.ok)continue;
      const m=await addFile(new File([await r.blob()],it.name+(it.video?'.mp4':'.png'),{type:it.video?'video/mp4':'image/png'}));if(m){addMedia(m);done.add(it.file);n++}}
    toast(n?`${n} פריטים נוספו לטיימליין`:items.length?'כל הפריטים כבר נוספו':'עוד אין איורים מוכנים');if(n)modal('#illm',false)}catch(e){toast(e.message)}b.disabled=false};
}
"""
# file in the download: name under app/ on the web page
EXTRA = {
    "illus.py": "illus.py.txt", "skills.py": "skills.py.txt", "install_tools.py": "install_tools.py.txt",
    "hyperframes.files": "hyperframes.files.txt", "install-skills.bat": "install-skills.bat.txt",
    "tools-shell.bat": "tools-shell.bat.txt", "bin/yt-dlp.bat": "yt-dlp.bat.txt",
    "studio-ai/lmovie.py": "studio-lmovie.py.txt", "studio-ai/ui.html": "studio-ui.html.txt",
    "studio-ai/pro.py": "studio-pro.py.txt", "studio-ai/rtx.py": "studio-rtx.py.txt",
    "skill-alive/SKILL.md": "skill-alive.md.txt",
}
AS_IS = {"README.txt", "THIRD_PARTY_NOTICES.txt", "icon.ico", "icon.png"}

PAGE = [
    # A framed product photo must end below the headline of the ad, also after the slow zoom.
    ("  const lift=v===1?H*L.ph*.1:", "  if(!src.cut&&!L.wide){const k=(by-H*(.62+L.mid))/ph;if(k<1){ph*=k;pw*=k}}\n  const lift=!src.cut&&!L.wide?-H*.02:v===1?H*L.ph*.1:"),
    ("['icon.png','icon.png'],", "['icon.png','icon.png']," + ",".join(f"['{a}','{b}']" for a, b in EXTRA.items()) + ","),
    ("ייבוא מיוטיוב, אנימציות תלת-ממד ב-Blender ושמירה ישירה",
     "ייבוא מיוטיוב, אנימציות תלת-ממד ב-Blender, סטודיו שהופך תמונות לאיורים מונפשים, התקנת סקילים ל-Claude Code ושמירה ישירה"),
    ("חיוך אמיתי, מבט אחד לשני, נפנוף וצחוק דורשים מודל וידאו גנרטיבי.", "חיוך, מבט אחד לשני, נפנוף וצחוק של הדמויות המאוירות דורשים מודל וידאו גנרטיבי."),
    (": תנועה אמיתית של האנשים ומעברים שבהם הם זזים", ": תנועה של הדמויות המאוירות ומעברים שבהם הן זזות"),
    ("🎬 הנפשת AI: תנועה אמיתית ${", "🎬 הנפשת AI ${"),
    ("שמזיז באמת את האנשים בתמונה:", "שמנפיש את התמונה (אנשים הופכים קודם לדמויות מאוירות):"),
    ("דמויות חיות: זזות באמת, וכל תמונה", "דמויות מאוירות חיות: כל תמונה"),
    ("  try{\n    const body={img:await aiJpeg(media.get(c.m),W,H)",
     "  try{\n    if(['scene','pspin','ppush','plight'].includes(c.aiPre)){await faceAll([pm]);if(pm.face&&!pm.face.none)c.aiPre='alive'}\n"
     "    const body={img:await aiJpeg(media.get(c.m),W,H)"),
    ("const LMV='2026.12.31'", f"const LMV='{VERSION}'"),
    ("function localUI(){", "function localUI(){illusUI();famLoop();"),
    ("/* ---------- boot ---------- */", STUDIO_JS + (HERE / "family.js").read_text("utf-8") + "/* ---------- boot ---------- */"),
    ("starting:'⏳ מכין',", "starting:'⏳ מכין',illustrate:'🎨 הופך את האנשים לדמויות מאוירות',"),
    (":s.state==='queued'?'⏳ בתור אצל הספק'", ":s.state==='illustrate'?'🎨 הופך את האנשים לדמויות מאוירות':s.state==='queued'?'⏳ בתור אצל הספק'"),
    ('<h2>🎬 הנפשת AI: תנועה אמיתית</h2>`;', '<h2>🎬 הנפשת AI</h2><p class="note">אנשים בתמונה הופכים קודם לדמויות מאוירות, והאיור הוא שזז. נוף ומוצרים מונפשים כמו שהם.</p>`;'),
    ("scene:'נוף חי, בלי אנשים'", "scene:'נוף חי (רק לתמונה בלי אנשים)'"),
    ('<small id="aaisub">תנועה אמיתית: נשימה, מצמוץ, חיוך ומבט. רץ ברקע אחרי העריכה</small>',
     '<small id="aaisub">האנשים הופכים לדמויות מאוירות שזזות. רץ ברקע אחרי העריכה</small>'),
    ("'תנועה אמיתית: נשימה, מצמוץ, חיוך ומבט. רץ ברקע אחרי העריכה, דרך '", "'האנשים הופכים לדמויות מאוירות שזזות. רץ ברקע אחרי העריכה, דרך '"),
]
INSTALL = [
    ("(version 2026.12.31)", f"(version {VERSION})"),
    ("for %%K in (numpy edge-tts", "for %%K in (imageio-ffmpeg numpy edge-tts"),
    ("lm_blender.py aivid.py", "lm_blender.py illus.py skills.py install_tools.py hyperframes.files install-skills.bat tools-shell.bat aivid.py"),
    ('xcopy /e /i /y /q "mp" "C:\\Lmovie\\mp" >nul || set "CPERR=1"\n',
     'xcopy /e /i /y /q "mp" "C:\\Lmovie\\mp" >nul || set "CPERR=1"\n'
     'xcopy /e /i /y /q "studio-ai" "C:\\Lmovie\\studio-ai" >nul || set "CPERR=1"\n'
     'xcopy /e /i /y /q "bin" "C:\\Lmovie\\bin" >nul || set "CPERR=1"\n'
     'xcopy /e /i /y /q /h "skill-alive" "C:\\Lmovie\\.claude\\skills\\alive" >nul || set "CPERR=1"\n'),
    ('start "" wscript.exe "C:\\Lmovie\\launch.vbs"\n',
     'start "" wscript.exe "C:\\Lmovie\\launch.vbs"\n'
     'echo.\necho  The skills and editing tools install in a second window. You can already use Lmovie.\n'
     'start "Lmovie skills" cmd /c "C:\\Lmovie\\install-skills.bat"\n'),
]
README = """

סטודיו איורים (חדש בגרסה הזו)
=============================
- כפתור "🎨 סטודיו איורים" למעלה: מעלים תמונה או כותבים תיאור, בוחרים סגנון, מקבלים איור ומנפישים אותו.
  "הוסף לטיימליין" מכניס את התוצאות לעורך.
- "סרט משפחתי" במסך הפתיחה: מעלים תמונות וסרטונים קצרים. הסרט נבנה מיד, והדמויות המאוירות נכנסות אליו לבד כשהן מוכנות.
- צריך ComfyUI פתוח. בפעם הראשונה לוחצים "הורד את המודלים והמשך לבד" (כ-10GB לאיור, ועוד כ-11.5GB להנפשה קלה).
- אנשים מתמונה זזים בתנועות מרשימה קבועה. תיאור חופשי זמין לסצנות שנכתבות מאפס.
- שינוי בהנפשת AI של העורך: אנשים מתמונה הופכים קודם לדמויות מאוירות, והאיור הוא שמונפש. נוף ומוצרים כמו קודם.
  מה שכתוב למעלה על תנועה אמיתית של אנשים מהתמונה כבר לא נכון בגרסה הזו.

הנפשה מקצועית: Wan2GP, NVIDIA ו-Blender
========================================
- "הנפשה מקצועית בלחיצה" בסטודיו: איור, הנפשה ב-Wan2GP, וגימור NVIDIA RTX ל-1080p. "הכן הכול והרכב סרט" עושה את זה לכל הסצנות.
- אם Wan2GP כבר מותקן במחשב, התוכנה מוצאת אותו לבד. אם לא, מדביקים את התיקייה שלו בהגדרות החיבור.
  כדאי לסגור את החלון של Wan2GP לפני הנפשה, כדי לא לחלק את זיכרון הכרטיס.
- גימור NVIDIA צריך כרטיס RTX ודרייבר 570.65 ומעלה. Wan2GP עם CUDA 13 צריך דרייבר 580 ומעלה.
- Blender משמש את לשונית ה-3D של העורך: קרוסלות, כותרות ותמונות בתלת-ממד. הוא לא מנפיש דמויות.
- ההנפשה נעשית בעזרת WanGP מאת DeepBeepMeep (github.com/deepbeepmeep/Wan2GP), תוכנה נפרדת ברישיון WanGP Community License.
  NVIDIA RTX Video (nvidia-vfx) הוא רכיב קנייני של NVIDIA ומורד מהאתר שלה. שניהם לא כלולים בחבילה הזו.

סקילים וכלים
============
- install-skills.bat בתיקייה C:\\Lmovie מתקין את הסקילים ואת editly, yt-dlp ו-video-use. ההתקנה הראשית מפעילה אותו לבד.
- לשימוש: פותחים את tools-shell.bat וכותבים claude. הסקילים פעילים רק בתיקייה C:\\Lmovie.
- anything2explainer ו-video-talkcraft חינמיים לשימוש לא מסחרי בלבד.
- OpenMontage ו-herk-edit-kit הם פרויקטים שלמים, בתיקייה C:\\Lmovie\\projects. פותחים שם claude ומבקשים להשלים את ההתקנה.
"""


def patch(path, changes):
    text = path.read_bytes().decode("utf-8")
    crlf = "\r\n" in text
    text = text.replace("\r\n", "\n")
    for old, new in changes:
        if text.count(old) != 1:
            sys.exit(f"{path.name}: expected exactly one match, found {text.count(old)}: {old[:80]!r}")
        text = text.replace(old, new)
    path.write_bytes((text.replace("\n", "\r\n") if crlf or path.suffix == ".bat" else text).encode("utf-8"))


def build(editor, output, page=None):
    with tempfile.TemporaryDirectory() as work:
        app = Path(work) / "Lmovie"
        shutil.copytree(editor, app)
        patch(app / "server.py", SERVER)
        patch(app / "aivid.py", AIVID)
        patch(app / "index.html", PAGE)
        patch(app / "install.bat", INSTALL)
        with open(app / "README.txt", "a", encoding="utf-8") as readme:
            readme.write(README)
        for name in ("illus.py", "skills.py", "install_tools.py", "hyperframes.files", "install-skills.bat", "tools-shell.bat"):
            shutil.copy(HERE / name, app / name)
        shutil.copytree(HERE / "bin", app / "bin")
        shutil.copytree(HERE / ".claude" / "skills" / "alive", app / "skill-alive")
        (app / "studio-ai").mkdir()
        for name in ("lmovie.py", "ui.html", "pro.py", "rtx.py"):
            shutil.copy(HERE / name, app / "studio-ai" / name)
        if page:
            (page / "app").mkdir(parents=True, exist_ok=True)
            shutil.copy(app / "index.html", page / "index.html")
            for file in app.rglob("*"):
                name = file.relative_to(app).as_posix()
                if file.is_file() and name.split("/")[0] not in ("fonts", "mp", "b3d", "vendor"):
                    shutil.copy(file, page / "app" / (name if name in AS_IS else EXTRA.get(name) or name + ".txt"))
        with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED) as pack:
            for file in sorted(app.rglob("*")):
                if file.is_file():
                    pack.write(file, file.relative_to(work))


if __name__ == "__main__":
    build(*map(Path, sys.argv[1:]))
