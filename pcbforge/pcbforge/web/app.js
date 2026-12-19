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
  playing = false; cancelAnimationFrame(raf);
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
  if (playing){ stopPower(); drawScope(0); return; }
  playing = true; $("#power").classList.add("on"); $("#power").textContent = "כבה"; runSim();
};
$("#reset-values").onclick=()=>{ resetValues(); if(playing) runSim(); };
$("#download").onclick=async()=>{
  if (window.pywebview && window.pywebview.api){
    const r = await window.pywebview.api.save_fab(DID);
    $("#saved").textContent = r.ok ? "נשמר: "+r.path : "";
  } else { location.href = "/api/fab/"+DID+".zip"; }
};
init();

// ================= free circuit editor =================
let KINDS = null, FS = {title:"", parts:[], parent:null, supply:null};
const PREF = {resistor:"R", capacitor:"C", led:"D", diode:"D", npn:"Q", ne555:"U", regulator:"U", connector:"J"};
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
