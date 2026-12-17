"use strict";
const $ = s => document.querySelector(s);
const NAME = "astable555";
let P = null, SIM = null, side = "top", playing = false, t0 = 0, raf = 0;
const VALS = {};               // what-if values (SI units)
const EDITABLE = [["R1","ohms","Ω"],["R2","ohms","Ω"],["C1","farads","F"],["R3","ohms","Ω"]];
const CH = [
  {k:"OUT", name:"OUT – יציאת 555 (פין 3)", col:"#ffd60a", unit:"V", on:true},
  {k:"THR", name:"קבל תזמון C1 (פין 6/2)", col:"#4cc9f0", unit:"V", on:true},
  {k:"VCC", name:"מתח הזנה", col:"#ff6b6b", unit:"V", on:false},
  {k:"I_LED", name:"זרם הלד", col:"#b5f56a", unit:"mA", on:false},
  {k:"I_SUP", name:"זרם מהספק", col:"#f4a261", unit:"mA", on:false},
];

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

async function load(){
  const v = await (await fetch("/api/version")).json(); $("#ver").textContent = "v"+v.version;
  P = await (await fetch("/api/project/"+NAME)).json();
  $("#ptitle").textContent = P.title; $("#pdesc").textContent = P.description;
  $("#schematic").innerHTML = P.svg.schematic;
  // netlist
  let h = "<table><tr><th>רשת</th><th>מחוברים</th></tr>";
  for (const [n, pins] of Object.entries(P.nets)) h += `<tr><td><b class="mono">${n}</b></td><td class="mono">${pins.join("  ")}</td></tr>`;
  $("#netlist").innerHTML = h + "</table>";
  $("#erc").innerHTML = P.erc.length ? P.erc.map(e=>`<div class="w danger">${e}</div>`).join("") : `<div class="w good">✔ כל הפינים מחוברים, אין חיבורים כפולים.</div>`;
  renderBoard();
  // DRC
  const d = P.drc;
  $("#drc").innerHTML = (d.ok ? `<div class="w good">✔ עבר: אין הפרות מרווח, כל הרשתות מחוברות.</div>` :
      d.violations.map(x=>`<div class="w danger">${x.msg}</div>`).join("")) +
    `<table><tr><td>מסלולים</td><td>${d.stats.tracks}</td></tr><tr><td>ויות</td><td>${d.stats.vias}</td></tr>
     <tr><td>אורך נחושת</td><td>${d.stats.length_mm} מ"מ</td></tr><tr><td>גודל כרטיס</td><td>${P.board.w} × ${P.board.h} מ"מ, ${P.board.layers} שכבות</td></tr></table>`;
  const R = P.rules, rr = [["רוחב מסלול",R.trace_w+" מ\"מ"],["רוחב מסלול הזנה",R.power_trace_w+" מ\"מ"],["מרווח מינימלי",R.clearance+" מ\"מ"],
    ["ויה (קוטר/קדח)",R.via_dia+" / "+R.via_drill+" מ\"מ"],["מרחק משפת הכרטיס",R.edge_clearance+" מ\"מ"],["מינימום של JLCPCB","0.127 מ\"מ מסלול/מרווח, קדח 0.3"]];
  $("#rules").innerHTML = rr.map(([a,b])=>`<tr><td>${a}</td><td>${b}</td></tr>`).join("");
  // BOM
  let b = "<tr><th>מק\"ט</th><th>ערך</th><th>מארז</th><th>כמות</th><th>LCSC</th><th></th></tr>";
  for (const r of P.bom) b += `<tr><td class="mono">${r.designators}</td><td>${r.comment}</td><td class="mono">${r.footprint}</td><td>${r.qty}</td>
     <td class="mono">${r.lcsc}</td><td>${r.hand_solder?'<span class="tag hand">הלחמה ידנית</span>':r.basic?'<span class="tag basic">Basic</span>':'<span class="tag">Extended</span>'}</td></tr>`;
  $("#bom").innerHTML = b;
  // lab
  $("#labboard").innerHTML = P.svg.top;
  resetValues();
  $("#channels").innerHTML = CH.map((c,i)=>`<label><input type="checkbox" data-ch="${i}" ${c.on?"checked":""}><span class="sw" style="background:${c.col}"></span>${c.name}</label>`).join("");
  document.querySelectorAll("#channels input").forEach(el=>el.onchange=()=>{CH[+el.dataset.ch].on=el.checked; drawScope(curT());});
  drawScope(0);
}

function renderBoard(){ $("#boardview").innerHTML = side==="top" ? P.svg.top.replace('id="lab-led"','') : P.svg.bottom; }
function resetValues(){
  for (const [ref,key] of EDITABLE) VALS[ref] = P.parts.find(p=>p.ref===ref).params[key];
  $("#values").innerHTML = EDITABLE.map(([ref,key,u])=>`<div class="v"><b class="mono">${ref}</b><input data-ref="${ref}" value="${fmtSI(VALS[ref],"")}"><span class="unit">${u}</span></div>`).join("");
  document.querySelectorAll("#values input").forEach(el=>el.onchange=()=>{
    const x = parseSI(el.value); if (isNaN(x)||x<=0){ el.style.borderColor="#b3261e"; return; }
    el.style.borderColor=""; VALS[el.dataset.ref]=x; if (playing) runSim();
  });
}

async function runSim(){
  let vs = parseFloat($("#vnum").value); if ($("#reverse").checked) vs = -Math.abs(vs);
  $("#warn").innerHTML = `<p class="muted">מריץ סימולציה…</p>`;
  const r = await fetch("/api/simulate/"+NAME,{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({v_supply:vs, values:VALS, t_end:6})});
  SIM = await r.json();
  const led = $("#labboard #lab-led"), u1 = $('#labboard [data-ref="U1"]');
  const burned = !SIM.ok || vs > 16;
  u1 && u1.classList.toggle("burned", burned);
  $("#labboard .burnmsg")?.remove();
  if (burned) $("#labboard").insertAdjacentHTML("beforeend", `<div class="burnmsg">🔥 U1 נפגע בכרטיס אמיתי – ראה אזהרות</div>`);
  showMeas();
  t0 = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
}

function showMeas(){
  const w = SIM.warnings||[];
  $("#warn").innerHTML = w.length ? w.map(x=>`<div class="w ${x.level}">${x.msg}</div>`).join("") : `<div class="w good">✔ הכרטיס עובד בתנאי הבדיקה. אין חריגות.</div>`;
  if (!SIM.ok){ $("#meas").innerHTML=""; return; }
  const m = SIM.measurements;
  const rows = [["תדר נמדד", m.freq_hz!=null? m.freq_hz+" Hz":"—"],["תדר מחושב", m.freq_theory_hz+" Hz"],
    ["מחזור", m.period_s!=null? m.period_s+" s":"—"],["Duty נמדד", m.duty_pct!=null? m.duty_pct+" %":"—"],["Duty מחושב", m.duty_theory_pct+" %"],
    ["זרם לד (שיא)", m.led_peak_ma+" mA"],["זרם ממוצע מהספק", m.i_supply_avg_ma+" mA"],["הספק ממוצע", (SIM.v_supply*m.i_supply_avg_ma).toFixed(0)+" mW"]];
  $("#meas").innerHTML = rows.map(([a,b])=>`<tr><td>${a}</td><td>${b}</td></tr>`).join("");
}

function curT(){ if (!SIM||!SIM.ok||!playing) return 0; const T = SIM.t[SIM.t.length-1]; return ((performance.now()-t0)/1000) % T; }
function idxAt(t){ const a = SIM.t; let lo=0, hi=a.length-1; while(hi-lo>1){const m=(lo+hi)>>1; if(a[m]<=t) lo=m; else hi=m;} return lo; }

function tick(){
  if (!playing || !SIM || !SIM.ok){ setLed(0); return; }
  const t = curT(), i = idxAt(t), s = SIM.series;
  $("#tclock").textContent = `t = ${t.toFixed(2)} s`;
  $("#psu-v").textContent = s.VCC[i].toFixed(2); $("#psu-i").textContent = s.I_SUP[i].toFixed(1);
  const peak = Math.max(SIM.measurements.led_peak_ma, 0.001);
  setLed(Math.min(1, s.I_LED[i] / Math.max(peak, 2)) * (s.I_LED[i] > 0.05 ? 1 : 0));
  drawScope(t);
  raf = requestAnimationFrame(tick);
}
function setLed(b){
  const led = $("#labboard #lab-led"); if (!led) return;
  if (b>0){ led.setAttribute("fill", `rgb(255,${60+Math.round(140*b)},${40+Math.round(60*b)})`); led.style.filter = `drop-shadow(0 0 ${4+16*b}px rgba(255,60,40,${0.4+0.6*b}))`; led.setAttribute("opacity","1"); }
  else { led.setAttribute("fill","#5a1410"); led.style.filter="none"; led.setAttribute("opacity","0.9"); }
}

function drawScope(tcur){
  const cv = $("#scope"), g = cv.getContext("2d"), W = cv.width, H = cv.height;
  g.fillStyle = "#0b1410"; g.fillRect(0,0,W,H);
  g.strokeStyle = "#1d3326"; g.lineWidth = 1;
  for (let i=0;i<=10;i++){ g.beginPath(); g.moveTo(i*W/10,0); g.lineTo(i*W/10,H); g.stroke(); }
  for (let i=0;i<=8;i++){ g.beginPath(); g.moveTo(0,i*H/8); g.lineTo(W,i*H/8); g.stroke(); }
  g.font = "12px Consolas, monospace";
  if (!SIM || !SIM.ok){ g.fillStyle="#5d7a68"; g.fillText(SIM? "אין אות – בדוק אזהרות" : "NO SIGNAL – הפעל את הספק", W/2-90, H/2); return; }
  const T = SIM.t, Tend = T[T.length-1];
  const iv = Math.max(...SIM.series.VCC) * 1.1 || 1;
  let lab = 0;
  CH.forEach(ch => {
    if (!ch.on || !SIM.series[ch.k]) return;
    const d = SIM.series[ch.k];
    const max = ch.unit==="V" ? iv : Math.max(1, ...d)*1.15;
    g.strokeStyle = ch.col; g.lineWidth = 1.8; g.beginPath();
    for (let i=0;i<T.length;i++){
      const x = T[i]/Tend*W, y = H - d[i]/max*H;
      i? g.lineTo(x,y) : g.moveTo(x,y);
    }
    g.stroke();
    const div = max/8;
    g.fillStyle = ch.col; g.fillText(`${ch.k}  ${div.toPrecision(2)} ${ch.unit}/div`, 8, 16 + 15*lab++);
  });
  g.fillStyle = "#9fb7a7"; g.fillText(`${(Tend/10).toPrecision(2)} s/div`, W-90, H-8);
  if (playing){ const x = tcur/Tend*W; g.strokeStyle="rgba(255,255,255,.55)"; g.setLineDash([4,4]); g.beginPath(); g.moveTo(x,0); g.lineTo(x,H); g.stroke(); g.setLineDash([]); }
}

// --- events
document.querySelectorAll("nav button").forEach(b=>b.onclick=()=>{
  document.querySelectorAll("nav button").forEach(x=>x.classList.toggle("on",x===b));
  document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("on",x.id===b.dataset.tab));
});
$("#side-top").onclick=()=>{side="top";$("#side-top").classList.add("on");$("#side-bot").classList.remove("on");renderBoard();};
$("#side-bot").onclick=()=>{side="bottom";$("#side-bot").classList.add("on");$("#side-top").classList.remove("on");renderBoard();};
$("#vset").oninput=e=>{$("#vnum").value=e.target.value; if(!playing) $("#psu-v").textContent=(+e.target.value).toFixed(2);};
$("#vset").onchange=()=>{ if(playing) runSim(); };
$("#vnum").onchange=e=>{$("#vset").value=e.target.value; if(playing) runSim();};
$("#reverse").onchange=()=>{ if(playing) runSim(); };
$("#power").onclick=()=>{
  playing = !playing; $("#power").classList.toggle("on",playing); $("#power").textContent = playing? "כבה":"הפעל";
  if (playing) runSim(); else { cancelAnimationFrame(raf); $("#labboard .burnmsg")?.remove(); $('#labboard [data-ref="U1"]')?.classList.remove("burned"); setLed(0); $("#psu-i").textContent="0.0"; drawScope(0); }
};
$("#reset-values").onclick=()=>{ resetValues(); if(playing) runSim(); };
$("#download").onclick=async()=>{
  if (window.pywebview && window.pywebview.api){
    const r = await window.pywebview.api.save_fab(NAME);
    $("#saved").textContent = r.ok ? "נשמר: "+r.path : "";
  } else { location.href = "/api/fab/"+NAME+".zip"; }
};
load();
