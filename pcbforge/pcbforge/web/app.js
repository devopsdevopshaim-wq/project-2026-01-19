"use strict";
const $ = s => document.querySelector(s);
let DID = "astable555", P = null, SIM = null, side = "top", playing = false, t0 = 0, raf = 0;
const VALS = {};
const COLORS = ["#ffd60a", "#4cc9f0", "#ff6b6b", "#b5f56a", "#f4a261", "#c77dff", "#90e0ef"];
let CH = [];
const EXAMPLES = ["לד אדום שמהבהב פעם בשנייה מסוללה של 9V", "שני לדים ירוקים מהבהבים לסירוגין, 12 וולט",
  "ספק כוח שמוריד מ-12V ל-5V", "מייצב 3.3V ל-ESP32 מ-USB", "ארדואינו מפעיל ממסר 12V",
  "ESP32 שמדליק מנוע 6V של 300mA", "3 לדים כחולים על 12V", "מחלק מתח מ-24V ל-3.3V למדידה בארדואינו"];

function fmtSI(v, unit){
  const pre=[[1e6,"M"],[1e3,"k"],[1,""],[1e-3,"m"],[1e-6,"µ"],[1e-9,"n"],[1e-12,"p"]];
  for (const [m,p] of pre) if (Math.abs(v)>=m*0.999) return +(v/m).toPrecision(3)+p+unit;
  return v+unit;
}
function parseSI(s){
  s = String(s).trim().replace(/[ΩFfh]$/,"").replace("µ","u");
  const m = s.match(/^([0-9.]+)\s*([pnumkKM]?)$/); if(!m) return NaN;
  return parseFloat(m[1]) * ({p:1e-12,n:1e-9,u:1e-6,m:1e-3,k:1e3,K:1e3,M:1e6}[m[2]]||1);
}
const api = (u, body) => fetch(u, body ? {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(body)} : {}).then(r=>r.json());
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

function tab(name){
  document.querySelectorAll("nav button").forEach(x=>x.classList.toggle("on",x.dataset.tab===name));
  document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("on",x.id===name));
}

async function init(){
  const v = await api("/api/version"); $("#ver").textContent = "v"+v.version;
  $("#chips").innerHTML = EXAMPLES.map(e=>`<button>${esc(e)}</button>`).join("");
  document.querySelectorAll("#chips button").forEach(b=>b.onclick=()=>{ $("#req").value=b.textContent; $("#req").focus(); });
  const T = await api("/api/templates");
  $("#tpls").innerHTML = Object.entries(T).map(([k,t])=>`<div class="tplcard"><div><b>${esc(t.he)}</b><br><small>${Object.values(t.params).map(esc).join(" · ")}</small></div>
     <button class="ghost" data-tpl="${k}">פתח דוגמה</button></div>`).join("");
  document.querySelectorAll("[data-tpl]").forEach(b=>b.onclick=()=>makeDesign({template:b.dataset.tpl, params:{}}));
  await refreshSettings();
  await refreshDesigns();
  await loadDesign(DID);
}

async function refreshSettings(){
  const s = await api("/api/settings");
  const has = s.has_gemini || s.has_claude;
  $("#use-ai").disabled = !has; if (!has) $("#use-ai").checked = false;
  $("#ai-state").textContent = has ? `(${s.provider==="claude" && s.has_claude ? "Claude" : s.has_gemini ? "Gemini" : "Claude"})` : "(אין מפתח, ראה ⚙)";
  $("#s-provider").value = s.provider; $("#s-gmodel").value = s.gemini_model||""; $("#s-cmodel").value = s.claude_model||"";
  $("#s-gemini-ok").textContent = s.has_gemini ? "שמור ✔" : ""; $("#s-claude-ok").textContent = s.has_claude ? "שמור ✔" : "";
}

async function refreshDesigns(){
  const L = await api("/api/designs");
  $("#design").innerHTML = L.map(d=>`<option value="${d.id}">${esc(d.title || d.text || d.id)}</option>`).join("");
  $("#design").value = DID;
  $("#del").disabled = DID === "astable555";
}

async function makeDesign(body){
  $("#result").innerHTML = `<p><span class="spinner"></span>מתכנן מעגל, מסדר רכיבים ומנתב כרטיס…</p>`;
  $("#go").disabled = true;
  const r = await api("/api/design", body);
  $("#go").disabled = false;
  let h = "";
  if (r.ai_error) h += `<div class="w warn">AI: ${esc(r.ai_error)} ← השתמשתי בהבנה המקומית.</div>`;
  if (!r.ok){
    h += `<div class="w danger">${esc(r.reason||"לא הצלחתי לבנות את המעגל.")}</div>` + (r.understood||[]).map(u=>`<div class="w warn">${esc(u)}</div>`).join("");
    $("#result").innerHTML = h; return;
  }
  DID = r.id; await refreshDesigns(); await loadDesign(DID);
  h += `<h3>מה הבנתי</h3>` + P.understood.map(u=>`<div class="w good">${esc(u)}</div>`).join("") +
       `<h3>מה תוכנן</h3><p><b>${esc(P.title)}</b>. ${esc(P.description)}</p><ul class="notes">${P.notes.map(n=>`<li>${esc(n)}</li>`).join("")}</ul>
       <p>כרטיס ${P.board.w}×${P.board.h} מ"מ · ${P.parts.length} רכיבים · DRC ${P.drc.ok?'<b class="ok">עבר</b>':'<b class="bad">נכשל</b>'}
       · מקור: ${P.source.startsWith("ai")? "AI ("+esc(P.source.slice(3))+")" : P.source==="template" ? "תבנית" : "הבנה מקומית"}</p>
       <div class="row"><button class="ghost" onclick="tab('schem')">לשרטוט ←</button><button class="ghost" onclick="tab('board')">לכרטיס ←</button>
       <button class="ghost" onclick="tab('lab')">למעבדה ←</button><button class="ghost" onclick="tab('fab')">לייצור ←</button></div>`;
  $("#result").innerHTML = h;
}

async function loadDesign(id){
  stopPower();
  P = await api("/api/project/"+id);
  $("#pdesc").textContent = P.description;
  $("#schematic").innerHTML = P.svg.schematic;
  let h = "<table><tr><th>רשת</th><th>מחוברים</th></tr>";
  for (const [n, pins] of Object.entries(P.nets)) h += `<tr><td><b class="mono">${n}</b></td><td class="mono">${pins.join("  ")}</td></tr>`;
  $("#netlist").innerHTML = h + "</table>";
  $("#erc").innerHTML = P.erc.length ? P.erc.map(e=>`<div class="w danger">${esc(e)}</div>`).join("") : `<div class="w good">✔ כל הפינים מחוברים, אין חיבורים כפולים.</div>`;
  $("#notes").innerHTML = (P.notes.length ? P.notes : ["ערכי הדוגמה תוכננו ידנית (ראה README)."]).map(n=>`<li>${esc(n)}</li>`).join("");
  renderBoard();
  const d = P.drc;
  $("#drc").innerHTML = (d.ok ? `<div class="w good">✔ עבר: אין הפרות מרווח, כל הרשתות מחוברות.</div>` :
      d.violations.map(x=>`<div class="w danger">${esc(x.msg)}</div>`).join("") + (d.unrouted.length? `<div class="w danger">לא נותבו: ${d.unrouted.join(", ")}</div>`:"")) +
    `<table><tr><td>מסלולים</td><td>${d.stats.tracks}</td></tr><tr><td>ויות</td><td>${d.stats.vias}</td></tr>
     <tr><td>אורך נחושת</td><td>${d.stats.length_mm} מ"מ</td></tr><tr><td>גודל כרטיס</td><td>${P.board.w} × ${P.board.h} מ"מ, ${P.board.layers} שכבות</td></tr></table>`;
  const R = P.rules, rr = [["רוחב מסלול",R.trace_w+" מ\"מ"],["רוחב מסלול הזנה",R.power_trace_w+" מ\"מ"],["מרווח מינימלי",R.clearance+" מ\"מ"],
    ["ויה (קוטר/קדח)",R.via_dia+" / "+R.via_drill+" מ\"מ"],["מרחק משפת הכרטיס",R.edge_clearance+" מ\"מ"],["מינימום של JLCPCB","0.127 מ\"מ מסלול/מרווח, קדח 0.3"]];
  $("#rules").innerHTML = rr.map(([a,b])=>`<tr><td>${a}</td><td>${b}</td></tr>`).join("");
  let b = "<tr><th>מק\"ט</th><th>ערך</th><th>מארז</th><th>כמות</th><th>LCSC</th><th></th></tr>";
  for (const r of P.bom) b += `<tr><td class="mono">${r.designators}</td><td>${esc(r.comment)}</td><td class="mono">${r.footprint}</td><td>${r.qty}</td>
     <td class="mono">${r.lcsc || '<span class="bad">לבחירה</span>'}</td><td>${r.hand_solder?'<span class="tag hand">הלחמה ידנית</span>':r.basic?'<span class="tag basic">Basic</span>':'<span class="tag">Extended</span>'}</td></tr>`;
  $("#bom").innerHTML = b;
  // lab
  const lab = P.lab || {};
  $("#labboard").innerHTML = P.svg.top;
  const sv = P.supply;
  $("#vset").max = Math.max(20, Math.ceil(sv.max_v*1.4)); setV(sv.default_v);
  $("#sig").classList.toggle("hidden", !lab.signal);
  if (lab.signal){ $("#sig-kind").value = lab.signal.kind||"square"; $("#sig-f").value = lab.signal.freq; $("#sig-a").value = lab.signal.amp; }
  $("#load").classList.toggle("hidden", !lab.load);
  if (lab.load){ $("#load-title").textContent = lab.load.label || "עומס ביציאה"; $("#load-ma").max = lab.load.max_ma;
    $("#load-ma").step = lab.load.max_ma <= 10 ? 0.1 : 1; $("#load-ma").value = lab.load.default_ma; showLoad(); }
  resetValues();
  CH = (lab.probes||[]).map((p,i)=>({...p, col: COLORS[i % COLORS.length], unit: p.type==="v" ? "V" : "mA"}));
  $("#channels").innerHTML = CH.map((c,i)=>`<label><input type="checkbox" data-ch="${i}" ${c.on?"checked":""}><span class="sw" style="background:${c.col}"></span>${esc(c.label)}</label>`).join("");
  document.querySelectorAll("#channels input").forEach(el=>el.onchange=()=>{CH[+el.dataset.ch].on=el.checked; drawScope(curT());});
  $("#meas").innerHTML = ""; $("#warn").innerHTML = `<p class="muted">הפעל את הספק כדי להריץ בדיקה.</p>`;
  SIM = null; drawScope(0);
  setupLogic();
  $("#design").value = id; $("#del").disabled = id === "astable555";
}

function setV(v){ $("#vset").value = v; $("#vnum").value = v; $("#psu-v").textContent = (+v).toFixed(2); }
function showLoad(){ const v = +$("#load-ma").value; $("#load-val").textContent = v>0 ? v+" mA (בזרם נומינלי)" : "ללא עומס"; }
function renderBoard(){ $("#boardview").innerHTML = side==="top" ? P.svg.top.replace(/ id="lab-led-[^"]+"/g,'') : P.svg.bottom; }
function resetValues(){
  const ed = (P.lab && P.lab.editable) || [];
  for (const k in VALS) delete VALS[k];
  for (const [ref,key] of ed) VALS[ref] = P.parts.find(p=>p.ref===ref).params[key];
  $("#values").innerHTML = ed.length ? ed.map(([ref,key])=>`<div class="v"><b class="mono">${ref}</b><input data-ref="${ref}" value="${fmtSI(VALS[ref],"")}"><span class="unit">${key==="ohms"?"Ω":"F"}</span></div>`).join("")
     : `<p class="muted">אין ערכים לשינוי במעגל הזה.</p>`;
  document.querySelectorAll("#values input").forEach(el=>el.onchange=()=>{
    const x = parseSI(el.value); if (isNaN(x)||x<=0){ el.style.borderColor="#b3261e"; return; }
    el.style.borderColor=""; VALS[el.dataset.ref]=x; if (playing) runSim();
  });
}

async function runSim(){
  if (isLogic()) return runStatic();
  let vs = parseFloat($("#vnum").value); if ($("#reverse").checked) vs = -Math.abs(vs);
  $("#warn").innerHTML = `<p class="muted"><span class="spinner"></span>מריץ סימולציה…</p>`;
  const body = {v_supply: vs, values: VALS};
  if (P.lab.signal) body.signal = {kind: $("#sig-kind").value, freq: +$("#sig-f").value, amp: +$("#sig-a").value};
  if (P.lab.load) body.load_ma = +$("#load-ma").value;
  SIM = await api("/api/simulate/"+DID, body);
  const danger = !SIM.ok || (SIM.warnings||[]).some(w=>w.level==="danger");
  document.querySelectorAll('#labboard .body-ne555, #labboard .body-regulator, #labboard .body-npn').forEach(e=>e.classList.toggle("burned", !SIM.ok));
  $("#labboard .burnmsg")?.remove();
  if (danger) $("#labboard").insertAdjacentHTML("beforeend", `<div class="burnmsg">🔥 בכרטיס אמיתי רכיב ייפגע. ראה אזהרות</div>`);
  showMeas();
  t0 = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
}

function showMeas(){
  const w = SIM.warnings||[];
  $("#warn").innerHTML = w.length ? w.map(x=>`<div class="w ${x.level}">${esc(x.msg)}</div>`).join("") : `<div class="w good">✔ הכרטיס עובד בתנאי הבדיקה. אין חריגות.</div>`;
  if (!SIM.ok){ $("#meas").innerHTML=""; return; }
  $("#meas").innerHTML = SIM.measurements.map(m=>`<tr><td>${esc(m.label)}</td><td>${m.value} ${m.unit}</td></tr>`).join("");
}

function simEnd(){ return SIM.t[SIM.t.length-1]; }
function playLen(){ return Math.max(simEnd(), 2.0); }           // short simulations are shown in slow motion
function curT(){ if (!SIM||!SIM.ok||!playing) return 0; return (((performance.now()-t0)/1000) % playLen()) / playLen() * simEnd(); }
function idxAt(t){ const a = SIM.t; let lo=0, hi=a.length-1; while(hi-lo>1){const m=(lo+hi)>>1; if(a[m]<=t) lo=m; else hi=m;} return lo; }
function fmtT(t){ return simEnd() < 0.5 ? (t*1000).toFixed(2)+" ms" : t.toFixed(2)+" s"; }

function tick(){
  if (!playing || !SIM || !SIM.ok){ setLeds(null); return; }
  const t = curT(), i = idxAt(t);
  $("#tclock").textContent = `t = ${fmtT(t)}` + (simEnd() < 2 ? "  (הילוך איטי)" : "");
  const sup = SIM.series.I_SUP; $("#psu-i").textContent = sup ? sup[i].toFixed(1) : "—";
  setLeds(i);
  drawScope(t);
  raf = requestAnimationFrame(tick);
}
function setLeds(i){
  document.querySelectorAll("#labboard [data-led]").forEach(led=>{
    const ref = led.dataset.led, s = SIM && SIM.leds ? SIM.leds[ref] : null;
    const b = (i===null || !s) ? 0 : Math.min(1, s[i] / Math.max(SIM.led_peak[ref], 2)) * (s[i] > 0.05 ? 1 : 0);
    if (!led.dataset.base) led.dataset.base = led.getAttribute("fill");
    if (b>0){ led.setAttribute("fill", led.dataset.base); led.style.filter = `brightness(${1+0.6*b}) drop-shadow(0 0 ${4+16*b}px ${led.dataset.base})`; led.setAttribute("opacity", String(0.55+0.45*b)); }
    else { led.style.filter="brightness(.35)"; led.setAttribute("opacity","0.9"); }
  });
}

function drawScope(tcur){
  const cv = $("#scope"), g = cv.getContext("2d"), W = cv.width, H = cv.height;
  g.fillStyle = "#0b1410"; g.fillRect(0,0,W,H);
  g.strokeStyle = "#1d3326"; g.lineWidth = 1;
  for (let i=0;i<=10;i++){ g.beginPath(); g.moveTo(i*W/10,0); g.lineTo(i*W/10,H); g.stroke(); }
  for (let i=0;i<=8;i++){ g.beginPath(); g.moveTo(0,i*H/8); g.lineTo(W,i*H/8); g.stroke(); }
  g.font = "12px Consolas, monospace";
  if (!SIM || !SIM.ok){ g.fillStyle="#5d7a68"; g.fillText(SIM? "NO SIGNAL – ראה אזהרות" : "NO SIGNAL – הפעל את הספק", W/2-90, H/2); return; }
  const T = SIM.t, Tend = simEnd();
  const vch = CH.filter(c=>c.on && c.type==="v" && SIM.series[c.id]);
  const vmax = Math.max(1, ...vch.map(c=>Math.max(...SIM.series[c.id]))) * 1.1;
  let lab = 0;
  CH.forEach(ch => {
    if (!ch.on || !SIM.series[ch.id]) return;
    const d = SIM.series[ch.id];
    const max = ch.unit==="V" ? vmax : Math.max(1, ...d)*1.15;
    g.strokeStyle = ch.col; g.lineWidth = 1.8; g.beginPath();
    for (let i=0;i<T.length;i++){ const x = T[i]/Tend*W, y = H - Math.max(d[i],0)/max*H; i? g.lineTo(x,y) : g.moveTo(x,y); }
    g.stroke();
    g.fillStyle = ch.col; g.fillText(`${ch.id}  ${(max/8).toPrecision(2)} ${ch.unit}/div`, 8, 16 + 15*lab++);
  });
  g.fillStyle = "#9fb7a7"; const div = Tend/10; g.fillText(div < 0.5 ? `${+(div*1000).toPrecision(2)} ms/div` : `${+div.toPrecision(2)} s/div`, W-100, H-8);
  if (playing){ const x = tcur/Tend*W; g.strokeStyle="rgba(255,255,255,.55)"; g.setLineDash([4,4]); g.beginPath(); g.moveTo(x,0); g.lineTo(x,H); g.stroke(); g.setLineDash([]); }
}

function stopPower(){
  playing = false; cancelAnimationFrame(raf); logicStop();
  $("#power").classList.remove("on"); $("#power").textContent = "הפעל";
  $("#labboard .burnmsg")?.remove(); setLeds(null); $("#psu-i").textContent="0.0";
}

// --- events
document.querySelectorAll("nav button").forEach(b=>b.onclick=()=>tab(b.dataset.tab));
$("#go").onclick = () => { const t = $("#req").value.trim(); if (t) makeDesign({text:t, use_ai: $("#use-ai").checked}); };
$("#req").onkeydown = e => { if (e.key==="Enter" && (e.ctrlKey||e.metaKey)) $("#go").click(); };
$("#design").onchange = async e => { DID = e.target.value; await loadDesign(DID); };
$("#del").onclick = async () => { if (DID==="astable555" || !confirm("למחוק את המעגל הזה?")) return; await api("/api/delete",{id:DID}); DID="astable555"; await refreshDesigns(); await loadDesign(DID); };
$("#open-settings").onclick = () => $("#settings").classList.remove("hidden");
$("#s-close").onclick = () => $("#settings").classList.add("hidden");
$("#s-save").onclick = async () => {
  await api("/api/settings", {provider:$("#s-provider").value, gemini_key:$("#s-gemini").value, claude_key:$("#s-claude").value,
    gemini_model:$("#s-gmodel").value, claude_model:$("#s-cmodel").value});
  $("#s-gemini").value = ""; $("#s-claude").value = ""; await refreshSettings(); $("#settings").classList.add("hidden");
};
$("#s-clear").onclick = async () => { await api("/api/settings", {gemini_key:"", claude_key:"", clear_gemini_key:1, clear_claude_key:1}); await refreshSettings(); };
$("#side-top").onclick=()=>{side="top";$("#side-top").classList.add("on");$("#side-bot").classList.remove("on");renderBoard();};
$("#side-bot").onclick=()=>{side="bottom";$("#side-bot").classList.add("on");$("#side-top").classList.remove("on");renderBoard();};
$("#vset").oninput=e=>{$("#vnum").value=e.target.value; $("#psu-v").textContent=(+e.target.value).toFixed(2);};
$("#vset").onchange=()=>{ if(playing) runSim(); };
$("#vnum").onchange=e=>{$("#vset").value=e.target.value; $("#psu-v").textContent=(+e.target.value).toFixed(2); if(playing) runSim();};
$("#reverse").onchange=()=>{ if(playing) runSim(); };
["#sig-kind","#sig-f","#sig-a"].forEach(s=>$(s).onchange=()=>{ if(playing) runSim(); });
$("#load-ma").oninput=showLoad; $("#load-ma").onchange=()=>{ if(playing) runSim(); };
$("#power").onclick=()=>{
  if (playing){ stopPower(); if (!isLogic()) drawScope(0); return; }
  playing = true; $("#power").classList.add("on"); $("#power").textContent = "כבה"; runSim();
  if (isLogic()) logicStart();
};
$("#reset-values").onclick=()=>{ resetValues(); if(playing) runSim(); };
$("#download").onclick=async()=>{
  if (window.pywebview && window.pywebview.api){
    const r = await window.pywebview.api.save_fab(DID);
    $("#saved").textContent = r.ok ? "נשמר: "+r.path : "";
  } else { location.href = "/api/fab/"+DID+".zip"; }
};
$("#backup").onclick = async () => {
  if (window.pywebview && window.pywebview.api && window.pywebview.api.save_backup){
    const r = await window.pywebview.api.save_backup();
    if (r.ok) alert(`נשמר גיבוי של ${r.count} מעגלים:\n${r.path}\n\nשמור את הקובץ מחוץ למחשב (דיסק און קי, ענן).`);
  } else { location.href = "/api/backup"; }
};
$("#restore").onclick = () => $("#restore-file").click();
$("#restore-file").onchange = async e => {
  const f = e.target.files[0]; e.target.value = "";
  if (!f) return;
  let data;
  try { data = JSON.parse(await f.text()); } catch { alert("הקובץ לא נקרא: זה לא קובץ JSON תקין."); return; }
  const r = await api("/api/restore", data);
  if (!r.ok){ alert(r.reason || "השחזור נכשל."); return; }
  alert((r.added === 1 ? "שוחזר מעגל אחד." : `שוחזרו ${r.added} מעגלים.`) + (r.skipped ? `\n${r.skipped} כבר היו קיימים ונשארו כמו שהם.` : "") +
        (r.invalid ? `\n${r.invalid} לא תקינים ולא נוספו.` : "") + `\nסה"כ במערכת: ${r.total}.`);
  await refreshDesigns();
};
init();

// ================= free circuit editor =================
let KINDS = null, FS = {title:"", parts:[], parent:null, supply:null};
const PREF = {resistor:"R", capacitor:"C", led:"D", diode:"D", npn:"Q", ne555:"U", regulator:"U", connector:"J", opto:"U", mosfet:"Q", nano:"U"};
function pinsOf(p){
  if (p.kind==="connector"){ const n = Math.max(1, Math.min(10, parseInt(p.value)||2)); return Object.fromEntries([...Array(n)].map((_,i)=>[String(i+1), (p.pin_names||{})[String(i+1)]||String(i+1)])); }
  return KINDS[p.kind].pins;
}
function specToFS(spec){
  const pins = {};
  for (const [net, conns] of Object.entries(spec.nets||{})) for (const [r,pin] of conns) (pins[r] ||= {})[pin] = net;
  FS = {title: spec.title||"", parent:null, supply: spec.supply||null, lab: spec.lab||null, notes: spec.notes||[],
        parts: (spec.parts||[]).map(p=>({...p, net: pins[p.ref]||{}}))};
}
function fsToSpec(){
  const nets = {};
  for (const p of FS.parts) for (const [pin, net] of Object.entries(p.net||{})) if (net && net.trim() && pinsOf(p)[pin]) (nets[net.trim()] ||= []).push([p.ref, pin]);
  const spec = {name:"free", title: $("#f-title").value.trim() || "מעגל חופשי", nets, notes: FS.notes||[],
    parts: FS.parts.map(p=>({ref:p.ref, kind:p.kind, value:p.value, label:p.label||"", pin_names:p.pin_names||{}, ...(p.nc?{nc:p.nc}:{})}))};
  if (FS.supply) spec.supply = FS.supply;
  if (FS.lab) spec.lab = FS.lab;
  return spec;
}
function renderFS(){
  $("#f-title").value = FS.title||"";
  const nets = new Set(["GND"]); FS.parts.forEach(p=>Object.values(p.net||{}).forEach(n=>n&&nets.add(n)));
  $("#f-nets").innerHTML = [...nets].map(n=>`<option value="${esc(n)}">`).join("");
  let h = `<tr><th>מק"ט</th><th>סוג</th><th>ערך</th><th>חיבורים (שם רשת לכל פין)</th><th></th></tr>`;
  FS.parts.forEach((p,i)=>{
    const k = KINDS[p.kind], pins = pinsOf(p);
    const valIn = k.values ? `<select class="val" data-i="${i}" data-f="value">${k.values.map(v=>`<option ${v===p.value?"selected":""}>${v}</option>`).join("")}</select>`
      : p.kind==="led" ? `<select class="val" data-i="${i}" data-f="value">${["red","green","blue","yellow","white"].map(v=>`<option ${v===p.value?"selected":""}>${v}</option>`).join("")}</select>`
      : `<input class="val" data-i="${i}" data-f="value" value="${esc(p.value)}" title="${p.kind==="connector"?"מספר פינים":"ערך, למשל 4.7k או 100nF"}">`;
    h += `<tr><td><input class="ref" data-i="${i}" data-f="ref" value="${esc(p.ref)}"></td><td>${esc(k.he)}${p.kind==="connector"?`<br><input class="val" data-i="${i}" data-f="label" value="${esc(p.label||"")}" placeholder="תווית">`:""}</td>
      <td>${valIn}</td><td><div class="pins">${Object.entries(pins).map(([pin,name])=>`<label class="pin">${esc(pin)} · ${esc(name)}
      <input list="f-nets" data-i="${i}" data-pin="${pin}" value="${esc((p.net||{})[pin]||"")}" class="${(p.net||{})[pin] || (p.nc||[]).includes(pin) ? "" : "empty"}" placeholder="${(p.nc||[]).includes(pin)?"לא מחובר":""}"></label>`).join("")}</div></td>
      <td><button class="ghost" data-del="${i}" title="מחק">✕</button></td></tr>`;
  });
  $("#f-parts").innerHTML = FS.parts.length ? h : `<tr><td class="muted">אין רכיבים. הוסף רכיב, טען את המעגל הנוכחי או ייבא מ-KiCad.</td></tr>`;
  document.querySelectorAll("#f-parts [data-f]").forEach(el=>el.onchange=()=>{ const p = FS.parts[+el.dataset.i];
    if (el.dataset.f==="ref"){ const old = p.ref; p.ref = el.value.trim().toUpperCase(); if (old!==p.ref) renderFS(); }
    else { p[el.dataset.f] = el.value; if (p.kind==="connector" && el.dataset.f==="value") renderFS(); } });
  document.querySelectorAll("#f-parts [data-pin]").forEach(el=>el.onchange=()=>{ const p = FS.parts[+el.dataset.i]; (p.net ||= {})[el.dataset.pin] = el.value.trim(); el.classList.toggle("empty", !el.value.trim()); renderNetsList(); });
  document.querySelectorAll("#f-parts [data-del]").forEach(el=>el.onclick=()=>{ FS.parts.splice(+el.dataset.del,1); renderFS(); });
}
function renderNetsList(){ const nets = new Set(["GND"]); FS.parts.forEach(p=>Object.values(p.net||{}).forEach(n=>n&&nets.add(n))); $("#f-nets").innerHTML=[...nets].map(n=>`<option value="${esc(n)}">`).join(""); }
function nextRef(kind){ const pre = PREF[kind]; let i=1; while (FS.parts.some(p=>p.ref===pre+i)) i++; return pre+i; }

function showBuildResult(r, el, extra=""){
  if (!r.ok){ el.innerHTML = extra + `<div class="w danger">${esc(r.reason||"הבנייה נכשלה")}</div>`; return false; }
  el.innerHTML = extra + (r.remarks||[]).map(x=>`<div class="w warn">${esc(x)}</div>`).join("") +
    `<div class="w good">✔ נבנה: ${P.parts.length} רכיבים, כרטיס ${P.board.w}×${P.board.h} מ"מ, DRC ${P.drc.ok?"עבר":"נכשל"}${P.erc.length?`, ${P.erc.length} הערות ERC`:""}.</div>
     ${P.erc.map(e=>`<div class="w danger">${esc(e)}</div>`).join("")}
     <div class="row"><button class="ghost" onclick="tab('schem')">לשרטוט ←</button><button class="ghost" onclick="tab('board')">לכרטיס ←</button>
     <button class="ghost" onclick="tab('lab')">למעבדה ←</button><button class="ghost" onclick="tab('improve');runReview()">לשיפור ★</button></div>`;
  return true;
}
async function afterNew(r, el, extra){
  if (r.ok){ DID = r.id; await refreshDesigns(); await loadDesign(DID); }
  showBuildResult(r, el, extra);
}

async function initFree(){
  KINDS = await api("/api/kinds");
  initPhoto();
  $("#f-kind").innerHTML = Object.entries(KINDS).map(([k,v])=>`<option value="${k}">${esc(v.he)}</option>`).join("");
  renderFS();
  $("#f-new").onclick = ()=>{ FS = {title:"", parts:[], parent:null, supply:null}; renderFS(); $("#f-result").innerHTML=""; };
  $("#f-load").onclick = async ()=>{ specToFS(await api("/api/spec/"+DID)); FS.parent = DID; renderFS(); $("#f-result").innerHTML = `<div class="w good">נטען: ${esc(P.title)}. שמירה יוצרת גרסה חדשה, והמקור נשאר.</div>`; };
  $("#f-add").onclick = ()=>{ const k = $("#f-kind").value; FS.parts.push({ref: nextRef(k), kind:k, value: KINDS[k].value, label:"", pin_names:{}, net:{}}); renderFS(); };
  $("#f-build").onclick = async ()=>{
    if (!FS.parts.length) return;
    $("#f-result").innerHTML = `<p><span class="spinner"></span>בודק חיבורים, מסדר רכיבים ומנתב…</p>`;
    const r = await api("/api/free", {spec: fsToSpec(), parent: FS.parent});
    await afterNew(r, $("#f-result"));
  };
  $("#f-file").onchange = async e=>{
    const f = e.target.files[0]; if (!f) return;
    $("#f-result").innerHTML = `<p><span class="spinner"></span>מייבא ${esc(f.name)}…</p>`;
    const r = await api("/api/import", {filename: f.name, content: await f.text()});
    e.target.value = "";
    const rep = (r.report||[]).length ? `<h3>דוח ייבוא</h3>` + r.report.map(x=>`<div class="w warn">${esc(x)}</div>`).join("") : "";
    await afterNew(r, $("#f-result"), rep);
    if (r.ok){ specToFS(await api("/api/spec/"+DID)); renderFS(); }
  };
}

// ================= PCB photo -> AI reading -> draft =================
let PH = [];
function shrinkImage(file, maxPx = 2000){
  return new Promise((ok, bad) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, maxPx / Math.max(img.width, img.height));
      const cv = document.createElement("canvas"); cv.width = Math.round(img.width*k); cv.height = Math.round(img.height*k);
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
      const d = cv.toDataURL("image/jpeg", 0.88); ok({mime: "image/jpeg", data: d.split(",")[1], preview: d}); };
    img.onerror = () => bad(new Error("bad image")); img.src = url;
  });
}
function confTag(c){ const k = c >= 0.75 ? "hi" : c >= 0.45 ? "mid" : "lo"; return `<span class="conf ${k}">${Math.round(c*100)}%</span>`; }
function initPhoto(){
  $("#ph-file").onchange = async e => {
    const files = [...e.target.files].slice(0, 4); e.target.value = "";
    PH = [];
    for (const f of files){ try { PH.push(await shrinkImage(f)); } catch { $("#ph-out").innerHTML = `<div class="w danger">${esc(f.name)}: לא תמונה תקינה.</div>`; } }
    $("#ph-thumbs").innerHTML = PH.map(x => `<img src="${x.preview}">`).join("");
    $("#ph-go").disabled = !PH.length;
  };
  $("#ph-go").onclick = async () => {
    $("#ph-go").disabled = true;
    $("#ph-out").innerHTML = `<p><span class="spinner"></span>ה-AI קורא את הכרטיס (עד דקה-שתיים)…</p>`;
    const r = await api("/api/photo", {images: PH.map(({mime, data}) => ({mime, data})), note: $("#ph-note").value.trim()});
    $("#ph-go").disabled = false;
    if (!r.ok){ $("#ph-out").innerHTML = `<div class="w danger">${esc(r.reason || "הפענוח נכשל")}</div>`; return; }
    const st = r.stats;
    let h = `<h3>מה הכרטיס כנראה עושה</h3><p>${esc(r.function || "לא ברור מהתמונה.")}</p>` +
      (r.summary.length ? `<ul>${r.summary.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>` : "") +
      (r.quality ? `<p class="muted">איכות הקריאה: ${esc(r.quality)}</p>` : "") +
      r.warnings.map(x=>`<div class="w warn">⚠ ${esc(x)}</div>`).join("") +
      `<div class="w ${st.pins_guess ? "warn" : "good"}">${st.parts} רכיבים מהספרייה, ${st.other} רכיבים אחרים · חיבורים: ${st.pins_seen} פינים "נראה", <b>${st.pins_guess} פינים "ניחוש"</b> לבדיקה במודד.</div>` +
      `<h3>רכיבים</h3><table><tr><th>מק"ט</th><th>סוג</th><th>ערך</th><th>סימון</th><th>מארז</th><th>ביטחון</th><th>הערה</th></tr>` +
      [...r.parts, ...r.other_parts].map(p => `<tr><td class="mono">${esc(p.ref)}</td><td>${esc(KINDS[p.kind] ? KINDS[p.kind].he : "אחר (לא בספרייה)")}</td>
        <td class="mono">${esc(p.value)}</td><td class="mono">${esc(p.marking)}</td><td class="mono">${esc(p.package)}</td><td>${confTag(p.confidence)}</td><td>${esc(p.note)}</td></tr>`).join("") + `</table>` +
      `<h3>חיבורים</h3><table><tr><th>רשת</th><th>פינים</th><th>ראיה</th></tr>` +
      r.nets.map(n => `<tr><td class="mono"><b>${esc(n.net)}</b></td><td class="mono">${esc(n.pins.join("  "))}</td>
        <td class="${n.evidence==="seen"?"ev-seen":"ev-guess"}">${n.evidence==="seen" ? "נראה בתמונה" : "ניחוש: לבדוק במודד"}</td></tr>`).join("") + `</table>` +
      r.issues.map(x=>`<div class="w warn">${esc(x)}</div>`).join("") +
      (r.other_parts.length ? `<p class="muted">רכיבים שאינם בספריית PCBForge לא נכנסים לטיוטה. אפשר להשתמש בדוח כרשימת חלקים, אבל לא לבנות מהם כרטיס כאן.</p>` : "") +
      `<div class="row gap"><button id="ph-draft" class="big small" ${r.parts.length ? "" : "disabled"}>✎ פתח כטיוטה בעורך</button>
       <span class="muted">מקור: ${esc(r.model || "")}</span></div>`;
    $("#ph-out").innerHTML = h;
    const b = $("#ph-draft");
    if (b) b.onclick = () => { specToFS(r.spec); renderFS();
      $("#f-result").innerHTML = `<div class="w warn">טיוטה מהתמונה נטענה לעורך למטה. בדוק כל ערך וכל חיבור שסומן "ניחוש" לפני "בדוק ובנה כרטיס".</div>`;
      $("#f-parts").scrollIntoView({behavior: "smooth"}); };
  };
}

// ================= review / auto improve =================
let RECS = [];
async function runReview(){
  $("#r-list").innerHTML = `<p><span class="spinner"></span>בודק במעבדה (מתח רגיל ומקסימלי) ומריץ כללי תכנון…</p>`; $("#r-actions").style.display="none";
  const r = await api("/api/review/"+DID, {use_ai: $("#r-ai").checked});
  if (r.ok===false){ $("#r-list").innerHTML = `<div class="w danger">${esc(r.reason)}</div>`; return; }
  RECS = r.recommendations;
  let h = r.ai_error ? `<div class="w warn">AI: ${esc(r.ai_error)} ← מוצגות רק המלצות הכללים.</div>` : "";
  h += `<p class="muted">מעבדה: ${r.metrics.danger_nominal} סכנות / ${r.metrics.warn_nominal} אזהרות במתח רגיל, ${r.metrics.danger_max} / ${r.metrics.warn_max} במתח המקסימלי.</p>`;
  h += RECS.length ? RECS.map((x,i)=>`<label class="rec"><input type="checkbox" data-r="${i}" ${x.auto && x.severity!=="info" ? "checked" : ""} ${x.auto?"":"disabled"}>
      <div><span class="sev ${x.severity}">${esc(x.severity_he)}</span> <b>${esc(x.title)}</b> ${x.source.startsWith("ai")?`<span class="src">AI</span>`:""}<br><small>${esc(x.why)}</small>
      ${x.auto?"":`<br><small><i>המלצה בלבד: לא ניתן להחיל אוטומטית.</i></small>`}</div></label>`).join("")
    : `<div class="w good">✔ לא נמצאו שיפורים נדרשים.</div>`;
  $("#r-list").innerHTML = h;
  $("#r-actions").style.display = RECS.some(x=>x.auto) ? "flex" : "none";
}
function metricsRow(label, m){ return `<tr><td>${label}</td><td>${m.danger_nominal}</td><td>${m.warn_nominal}</td><td>${m.danger_max}</td><td>${m.warn_max}</td></tr>`; }
async function runAuto(){
  $("#r-out").innerHTML = `<p><span class="spinner"></span>בונה ובודק כל שינוי בנפרד. זה עשוי לקחת דקה…</p>`; $("#r-auto").disabled = true;
  const r = await api("/api/improve/"+DID, {use_ai: $("#r-ai").checked});
  $("#r-auto").disabled = false;
  if (r.ok===false && !r.log){ $("#r-out").innerHTML = `<div class="w danger">${esc(r.reason)}</div>`; return; }
  const b = r.before, a = r.after;
  let h = `<table class="cmp"><tr><th></th><th>סכנות</th><th>אזהרות</th><th>סכנות (מקס')</th><th>אזהרות (מקס')</th></tr>${metricsRow("לפני", b.metrics)}${metricsRow("אחרי", a.metrics)}</table>
    <p>רכיבים: ${b.parts} ← ${a.parts} · כרטיס: ${b.board[0]}×${b.board[1]} ← ${a.board[0]}×${a.board[1]} מ"מ · DRC: ${a.drc?"עבר":"נכשל"}</p>
    <h3>מה נעשה</h3><ul class="log">` + (r.log.length ? r.log.map(e=>`<li>${e.kept?"✔":"✕"} <b>${esc(e.title)}</b>${e.source&&e.source.startsWith("ai")?' <span class="src">AI</span>':""}
      ${(e.changes||[]).length?`<br><small class="mono">${e.changes.map(esc).join(" · ")}</small>`:""}${e.reason?`<br><small class="bad">נדחה: ${esc(e.reason)}</small>`:""}</li>`).join("") : "<li>לא היה מה לשנות.</li>") + "</ul>";
  if ((r.remaining||[]).length) h += `<h3>נשאר לטיפולך</h3>` + r.remaining.map(x=>`<div class="w warn"><b>${esc(x.title)}</b>: ${esc(x.why)}</div>`).join("");
  if (r.id){ DID = r.id; await refreshDesigns(); await loadDesign(DID); h += `<div class="w good">נשמר כגרסה חדשה: ${esc(P.title)}. אפשר לעבור לשרטוט, לכרטיס, למעבדה ולייצור.</div>`; }
  $("#r-out").innerHTML = h;
}
async function applySelected(){
  const sel = [...document.querySelectorAll("#r-list [data-r]:checked")].map(el=>RECS[+el.dataset.r]);
  if (!sel.length) return;
  $("#r-out").innerHTML = `<p><span class="spinner"></span>מחיל ובונה מחדש…</p>`;
  const r = await api("/api/apply/"+DID, {recommendations: sel});
  await afterNew(r, $("#r-out"), sel.map(x=>`<div class="w good">✔ ${esc(x.title)}</div>`).join(""));
}
$("#r-run").onclick = runReview; $("#r-auto").onclick = runAuto; $("#r-apply").onclick = applySelected;
const _refreshSettings = refreshSettings;
refreshSettings = async function(){ await _refreshSettings(); const dis = $("#use-ai").disabled; $("#r-ai").disabled = dis; if (dis) $("#r-ai").checked = false; $("#r-ai-state").textContent = $("#ai-state").textContent; };
initFree();

// ================= assembly guide =================
$("#guide").onclick = () => { $("#guideframe").src = "/api/guide/" + DID + "?t=" + Date.now(); $("#guidebox").classList.remove("hidden"); };
$("#guide-close").onclick = () => $("#guidebox").classList.add("hidden");
$("#guide-print").onclick = () => $("#guideframe").contentWindow.print();


// ================= controller logic lab (state machine runs in the browser, same rules as the Python engine) =================
const LG = {m:null, state:null, ts:0, t:0, inp:{}, out:{}, log:[], hist:[], timer:0, last:0, events:[], sc:null, alive:false, viol:0};
const LG_DT = 0.05, FLASH_HZ = 1.0;
function isLogic(){ return !!(P && P.lab && P.lab.mode === "logic" && P.logic && P.logic.machine); }
function lgEv(e, env){
  switch(e[0]){
    case "num": return e[1];
    case "var": return env[e[1]];
    case "not": return !lgEv(e[1], env);
    case "and": return !!lgEv(e[1], env) && !!lgEv(e[2], env);
    case "or": return !!lgEv(e[1], env) || !!lgEv(e[2], env);
    case "cmp": { const a = lgEv(e[2], env), b = lgEv(e[3], env);
      return {"<":a<b, ">":a>b, "<=":a<=b, ">=":a>=b, "==":a==b}[e[1]]; }
  }
  throw new Error("bad expr");
}
function lgOutputs(state, t, steadyOnly){
  const m = LG.m, st = m.states[state], out = {};
  m.outputs.forEach(o => out[o.id] = false);
  for (const [o, mode] of Object.entries(st.steady || {})) out[o] = mode === "on" || (mode === "flash" && (steadyOnly || (t*FLASH_HZ) % 1 < 0.5));
  for (const [o, prm] of (st.pulse || [])) if (t < m.params[prm].v) out[o] = true;
  return out;
}
function lgEnv(){ const env = {...LG.inp, t: LG.ts}; for (const [k,v] of Object.entries(LG.m.params)) env[k] = v.v; return env; }
function lgReset(){
  const m = LG.m; LG.state = m.initial; LG.ts = 0; LG.t = 0; LG.log = []; LG.hist = []; LG.events = []; LG.sc = null; LG.viol = 0;
  m.inputs.forEach(x => LG.inp[x.id] = false);
  LG.out = lgOutputs(LG.state, 0);
  $("#lg-sc-msg").textContent = "";
  lgRender();
}
function lgLog(kind, text){ LG.log.push({t: LG.t, kind, text}); if (LG.log.length > 300) LG.log.shift(); }
function lgSetInput(id, v){
  if (LG.inp[id] === v) return;
  LG.inp[id] = v;
  const x = LG.m.inputs.find(i => i.id === id);
  lgLog("in", `${x.he}: ${v ? "כן" : "לא"}`);
}
function lgStep(){
  const m = LG.m;
  while (LG.events.length && LG.events[0][0] <= LG.t + 1e-9){ const [, id, v] = LG.events.shift(); lgSetInput(id, v); }
  const env = lgEnv();
  for (const tr of m.states[LG.state].go){
    if (lgEv(tr.ast, env)){
      lgLog("state", `${m.states[LG.state].he} ← ${m.states[tr.to].he}: ${tr.reason}`);
      LG.state = tr.to; LG.ts = 0; break;
    }
  }
  LG.out = lgOutputs(LG.state, LG.ts);
  const env2 = {...lgEnv()}; for (const [o,v] of Object.entries(LG.out)) env2["out_"+o] = v;
  for (const r of (m.safety_rules_ast || [])) if (lgEv(r.ast, env2)){ LG.viol++; if (LG.viol < 4) lgLog("bad", "הפרת בטיחות: " + r.he); }
  LG.hist.push({t: LG.t, s: LG.state, i: {...LG.inp}, o: {...LG.out}});
  while (LG.hist.length && LG.hist[0].t < LG.t - 60) LG.hist.shift();
  LG.ts += LG_DT; LG.t += LG_DT;
  if (LG.sc && LG.t >= LG.sc.t_end){
    const sc = LG.sc; LG.sc = null;
    const okFinal = !sc.expect_final || sc.expect_final === LG.state;
    $("#lg-sc-msg").innerHTML = `${okFinal && !LG.viol ? "✅" : "❌"} <b>${esc(sc.he)}</b>: הסתיים במצב "${esc(m.states[LG.state].he)}". ${esc(sc.expect_he || "")}`;
  }
}
function lgTick(){
  if (!LG.alive) return;
  const now = performance.now(), sp = +$("#lg-speed").value;
  let steps = Math.min(400, Math.round((now - LG.last) / 1000 * sp / LG_DT));
  if (steps > 0){ LG.last = now; const before = LG.state, outKey = JSON.stringify(lgOutputs(LG.state, 0, true));
    for (let k=0; k<steps; k++) lgStep();
    if (before !== LG.state && JSON.stringify(lgOutputs(LG.state, 0, true)) !== outKey) lgStaticSoon(); }
  lgRender();
  LG.timer = requestAnimationFrame(lgTick);
}
function logicStart(){ if (!isLogic()) return; lgReset(); LG.last = performance.now(); }
function logicStop(){ LG.alive = false; cancelAnimationFrame(LG.timer); if (LG.m){ lgRender(); } }
let lgStaticT = 0;
function lgStaticSoon(){ clearTimeout(lgStaticT); lgStaticT = setTimeout(()=>{ if (playing) runStatic(); }, 250); }
async function runStatic(){
  let vs = parseFloat($("#vnum").value); if ($("#reverse").checked) vs = -Math.abs(vs);
  const ins = {}, outs = {};
  LG.m.inputs.forEach(x => ins[x.terminal] = !!LG.inp[x.id] !== (x.wiring === "NC"));   // NC: opto lit when the contact is closed (= no event)
  const st = lgOutputs(LG.state || LG.m.initial, 0, true);
  LG.m.outputs.forEach(o => outs[o.terminal] = !!st[o.id]);
  const body = {v_supply: vs, signal: {inputs: ins, outputs: outs}};
  if (P.lab.load) body.load_ma = +$("#load-ma").value;
  SIM = await api("/api/simulate/"+DID, body);
  showMeas();
  $("#psu-i").textContent = SIM.ok ? (SIM.i_sup_avg_ma||0).toFixed(1) : "0.0";
  const wasAlive = LG.alive;
  LG.alive = playing && SIM.ok && (SIM.rail_v === undefined || SIM.rail_v >= 6.0);
  if (LG.alive && !wasAlive){ LG.last = performance.now(); LG.timer = requestAnimationFrame(lgTick); }
  if (!LG.alive) lgRender();
}
function lgRender(){
  const m = LG.m; if (!m) return;
  const st = m.states[LG.state] || m.states[m.initial];
  const box = $("#lg-state");
  if (!playing){ box.className = "lgstate off"; box.innerHTML = "הספק כבוי. הפעל את הספק משמאל כדי להריץ את הבקר."; }
  else if (!LG.alive){ box.className = "lgstate dead"; box.innerHTML = "הבקר לא פועל: מתח ההזנה לא מספיק או שיש תקלה. ראה אזהרות."; }
  else { box.className = "lgstate"; box.innerHTML = `${esc(st.he)} <small>${esc(st.desc || "")}</small>`; }
  $("#lg-clock").textContent = `t = ${LG.t.toFixed(1)} s · במצב ${LG.ts.toFixed(1)} s`;
  $("#lg-in").querySelectorAll(".lgin").forEach(b => b.classList.toggle("on", !!LG.inp[b.dataset.id]));
  $("#lg-out").querySelectorAll(".lgout").forEach(b => b.classList.toggle("on", playing && LG.alive && !!LG.out[b.dataset.id]));
  const lg = $("#lg-log"), html = LG.log.slice(-80).map(e => `<li><span class="t">${e.t.toFixed(1)}s</span> <span class="${e.kind}">${esc(e.text)}</span></li>`).join("");
  if (lg.dataset.n !== String(LG.log.length)){ lg.innerHTML = html; lg.dataset.n = String(LG.log.length); lg.scrollTop = lg.scrollHeight; }
  lgChart();
}
function lgChart(){
  const cv = $("#lg-chart"), g = cv.getContext("2d"), W = cv.width, H = cv.height, m = LG.m;
  g.fillStyle = "#0b1410"; g.fillRect(0,0,W,H);
  const rows = [...m.inputs.map(x=>({id:x.id, k:"i", col:"#ffd60a"})), ...m.outputs.map(o=>({id:o.id, k:"o", col: o.kind==="mosfet" ? "#ff9f1c" : "#2dd36f"}))];
  const top = 26, rh = (H - top - 6) / rows.length, L = 86, t1 = Math.max(LG.t, 60), t0 = t1 - 60;
  const X = t => L + (t - t0) / 60 * (W - L - 6);
  g.font = "12px Consolas, monospace";
  g.strokeStyle = "#1d3326"; for (let s=Math.ceil(t0/10)*10; s<=t1; s+=10){ g.beginPath(); g.moveTo(X(s),top); g.lineTo(X(s),H); g.stroke(); g.fillStyle="#5d7a68"; g.fillText(s+"s", X(s)+2, H-2); }
  // state bands
  let prev = null, xs = L;
  const pal = ["#16324f","#3a2f0b","#123d2a","#3b1f2b","#2a2550","#0f3a3a","#40210f"], ids = Object.keys(m.states);
  const band = (s, a, b) => { g.fillStyle = pal[ids.indexOf(s) % pal.length]; g.fillRect(a, 4, b-a, 18); g.fillStyle = "#cfe8d6";
    const name = m.states[s].he; if (b - a > g.measureText(name).width + 6){ g.save(); g.direction="rtl"; g.textAlign="center"; g.fillText(name, (a+b)/2, 17); g.restore(); } };
  for (const h of LG.hist){ if (h.s !== prev){ if (prev) band(prev, xs, X(h.t)); prev = h.s; xs = X(h.t); } }
  if (prev) band(prev, xs, X(LG.t));
  rows.forEach((r, k) => {
    const y0 = top + k*rh, hi = y0 + rh*0.2, lo = y0 + rh*0.8;
    g.fillStyle = "#9fb7a7"; g.fillText(r.id, 4, y0 + rh*0.6);
    g.strokeStyle = r.col; g.lineWidth = 1.8; g.beginPath();
    LG.hist.forEach((h, i) => { const v = (r.k==="i" ? h.i : h.o)[r.id]; const x = X(h.t), y = v ? hi : lo; i ? g.lineTo(x, y) : g.moveTo(x, y); });
    g.stroke();
  });
}
function setupLogic(){
  const on = isLogic();
  $("#logiclab").classList.toggle("hidden", !on); $("#logicinfo").classList.toggle("hidden", !on);
  $("#scopecard").classList.toggle("hidden", on); $("#analog-side").classList.toggle("hidden", on);
  if (on) $("#sig").classList.add("hidden");
  $("#labhint").textContent = on
    ? "כרטיס בקר: הלוגיקה רצה כאן באותם כללים כמו בקוד שנוצר ל-Nano. החלק החשמלי נבדק בחישוב DC לכל מצב של הכניסות והיציאות (אין סימולציה של המעבד עצמו). לא מחליף בדיקה בשטח."
    : "המעבדה מדמה את המעגל (MNA, צעד זמן קבוע) עם מודל התנהגותי של NE555. התוצאות קרובות לכרטיס אמיתי, אך לא מחליפות בדיקה במכשירים.";
  if (!on){ LG.m = null; return; }
  if (P.logic.error){ $("#lg-state").textContent = "שגיאה בלוגיקה: " + P.logic.error; return; }
  const m = LG.m = P.logic.machine;
  // safety rules are parsed on the server; rebuild their ASTs from the verify step's source names
  m.safety_rules_ast = P.logic.safety_ast || [];
  $("#lg-in").innerHTML = m.inputs.map(x => `<button class="lgin" data-id="${x.id}"><span class="dot"></span><span><b>${esc(x.he)}</b>
      <small>${esc(x.terminal)} · ${esc(x.pin)} · ${x.wiring === "NC" ? "NC (כבל קטוע = אירוע)" : "NO"}</small></span></button>`).join("");
  $("#lg-out").innerHTML = m.outputs.map(o => `<div class="lgout ${o.kind==="mosfet"?"lamp":""}" data-id="${o.id}"><span class="dot"></span><span><b>${esc(o.he)}</b>
      <small>${esc(o.terminal)} · D${esc(o.pin)}</small></span></div>`).join("");
  $("#lg-in").querySelectorAll(".lgin").forEach(b => b.onclick = () => {
    if (!playing || !LG.alive){ $("#lg-state").classList.add("dead"); return; }
    const id = b.dataset.id; LG.sc = null; lgSetInput(id, !LG.inp[id]);
    if (id === "BUTTON" && LG.inp[id]) LG.events.push([LG.t + 0.5, id, false]);
    lgStaticSoon(); lgRender();
  });
  $("#lg-sc").innerHTML = (m.scenarios || []).map((sc, i) => `<button class="ghost" data-i="${i}">▶ ${esc(sc.he)}</button>`).join("");
  $("#lg-sc").querySelectorAll("button").forEach(b => b.onclick = () => {
    if (!playing || !LG.alive){ $("#lg-sc-msg").textContent = "הפעל קודם את הספק."; return; }
    const sc = m.scenarios[+b.dataset.i];
    lgReset(); LG.sc = sc; LG.events = sc.events.map(e => [...e]).sort((a,b)=>a[0]-b[0]);
    $("#lg-sc-msg").textContent = `מריץ: ${sc.he}. צפוי: ${sc.expect_he || ""}`;
  });
  $("#lg-reset").onclick = () => { lgReset(); lgStaticSoon(); };
  const v = P.logic.verify;
  $("#lg-verify").innerHTML = (v.ok ? `<div class="w good">✔ הלוגיקה עברה את כל הבדיקות.</div>` : `<div class="w danger">✖ הלוגיקה נכשלה בחלק מהבדיקות.</div>`) +
    `<p>כללי בטיחות: ${(m.safety_rules||[]).map(r=>esc(r.he)).join(" · ")}</p>` +
    `<table><tr><th></th><th>תרחיש</th><th>צפוי</th><th>מצב בסוף</th></tr>` +
    v.scenarios.map(r => `<tr><td>${r.ok?"✅":"❌"}</td><td>${esc(r.he)}</td><td>${esc(r.expect)}</td><td>${esc(r.final_he)}</td></tr>`).join("") + `</table>` +
    `<p class="muted">${v.random_runs} ריצות אקראיות של כל הכניסות: ${v.n_violation_runs ? `<b class="bad">${v.n_violation_runs} עם הפרת בטיחות</b>` : "אין הפרת בטיחות"}; ` +
    `${v.stuck_runs ? `<b class="bad">${v.stuck_runs} לא חזרו למנוחה</b>` : "כולן חזרו למצב המנוחה"} תוך ${v.settle_s} שניות מהרגע שהכניסות נרגעו.</p>`;
  $("#lg-states").innerHTML = `<table><tr><th>מצב</th><th>יציאות</th><th>מעברים</th></tr>` + Object.entries(m.states).map(([sid, st]) => {
      const outs = [...Object.entries(st.steady||{}).map(([o,md]) => `${o}: ${md==="flash"?"מהבהב":"דולק"}`), ...(st.pulse||[]).map(([o,p]) => `${o}: פולס ${m.params[p].v}s`)];
      return `<tr><td><b>${esc(st.he)}</b><div class="mono muted">${sid}</div></td><td>${esc(outs.join(", ") || "הכול כבוי")}</td><td>` +
        st.go.map(g => `<span class="mono">${esc(g.cond)}</span> ← <b>${esc(m.states[g.to].he)}</b>`).join("<br>") + `</td></tr>`; }).join("") + `</table>` +
    `<p class="muted">פרמטרים: ${Object.entries(m.params).map(([k,p]) => `${esc(p.he)} = ${p.v}${p.unit ? " " + p.unit : ""}`).join(" · ")}</p>`;
  $("#lg-code").textContent = P.logic.firmware;
  $("#lg-wiring").innerHTML = P.svg.wiring || "";
  $("#lg-dl").onclick = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([P.logic.firmware], {type:"text/plain"}));
    a.download = P.name + ".ino"; a.click(); };
  LG.state = m.initial; LG.inp = {}; m.inputs.forEach(x => LG.inp[x.id] = false); LG.out = {}; LG.log = []; LG.hist = []; LG.t = 0; LG.ts = 0;
  lgRender();
}
