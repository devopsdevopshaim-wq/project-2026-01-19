/* ---------- family film: the original photos with camera movement, then illustrated characters, then the real videos ----------
   People in photos move only as illustrated characters (made by the illustration studio). Placeholder clips carry
   c.fam until their animation is ready, so the work continues after the window is closed and opened again. */
const FAM={files:[],run:false},FAMMAX=3;
const FAMSTY={human:'איור אנושי, פרופורציות טבעיות','3d':'אנימציה תלת־ממדית',anime:'אנימה',watercolor:'צבעי מים',comic:'קומיקס',clay:'פלסטלינה',oil:'ציור שמן'};
const FAMMO={smile:'חיוך ומצמוץ',wave:'נפנוף לשלום',talk:'שיחה',dance:'ריקוד',wind:'רוח ואווירה'};
$('.hcards').insertAdjacentHTML('beforeend','<button class="hc" data-h="fam" style="grid-column:1/-1"><div class="ico" style="font-size:24px">👪</div><span class="tag">חדש</span><b>סרט משפחתי</b><span>מעלים תמונות וסרטונים קצרים. מקבלים סרט: התמונות המקוריות, הדמויות המאוירות שלכם בתנועה, והסרטונים האמיתיים, עם כותרת ומוזיקה.</span></button>');
document.body.insertAdjacentHTML('beforeend',`<style>
#fam .card{width:min(760px,100%);max-height:calc(100vh - 32px);overflow:auto}
#fam h3{margin:0}#fam h4{margin:18px 0 8px}#fam .frow{display:grid;grid-template-columns:72px minmax(0,1fr) auto;gap:10px;align-items:center;margin-top:8px}
#fam .frow i{width:72px;height:54px;border-radius:8px;background:#000 center/cover;display:grid;place-items:center;font-style:normal}
#fam .frow small{color:var(--mut)}#fam .frow label{display:flex;gap:6px;align-items:center;margin-bottom:5px}#fam input[type=text],#fam select{width:100%}
#fam .f2{display:grid;grid-template-columns:1fr 1fr;gap:10px}#fam .f2 label{display:grid;gap:5px}
#famb{position:fixed;inset-inline-start:16px;bottom:44px;z-index:40;max-width:min(400px,calc(100vw - 32px));background:var(--p2);border:1px solid #c8794b;border-radius:12px;padding:12px 14px;display:grid;gap:8px}
@media(max-width:600px){#fam .f2{grid-template-columns:1fr}}
</style><div class="modal" id="fam"><div class="card">
<div style="display:flex;align-items:center;gap:10px"><h3 style="flex:1">👪 סרט משפחתי</h3><button class="ic" id="famx" title="סגור" aria-label="סגור">✕</button></div>
<h4>תמונות, סרטונים קצרים ומוזיקה</h4>
<label class="adrop" id="famdrop"><div><b>גררו קבצים או לחצו לבחירה</b>מספיק תמונה אחת וסרטון אחד של כמה שניות</div><input type="file" id="famfile" multiple accept="video/*,image/*,audio/*" hidden></label>
<div id="famlist"></div>
<h4>כותרות</h4><div class="f2"><label>פתיחה<input type="text" id="famt1" maxlength="60" placeholder="למשל: המשפחה שלנו"></label><label>סיום<input type="text" id="famt2" maxlength="60" placeholder="למשל: אוהבים אתכם"></label></div>
<h4>מראה</h4><div class="f2"><label>פורמט<select id="famasp"><option value="16:9">מסך רחב 16:9</option><option value="9:16">טלפון 9:16</option><option value="1:1">ריבוע 1:1</option></select></label>
<label class="famill">סגנון האיור<select id="famsty">${Object.entries(FAMSTY).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
<label class="famill">תנועת הדמויות<select id="fammo">${Object.entries(FAMMO).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label></div>
<p class="note" id="famnote"></p><button class="pri" id="famgo" style="width:100%;justify-content:center;text-align:center">צור סרט משפחתי</button></div></div>`);

function famRows(){
  const vis=k=>FAM.files.filter(x=>x.kind===k).length;
  $('#famlist').innerHTML=FAM.files.map((x,i)=>`<div class="frow"><i${x.kind==='image'?` style="background-image:url(${x.url})"`:''}>${x.kind==='video'?'🎬':x.kind==='audio'?'🎵':''}</i><div>${
    x.kind==='image'&&LOCAL?`<label><input type="checkbox" data-ill="${i}"${x.ill?' checked':''}>להפוך גם לדמויות מאוירות שזזות</label><input type="text" data-desc="${i}" maxlength="400" dir="auto" aria-label="מי בתמונה" placeholder="מי בתמונה? באנגלית: a man with a short beard; a woman with a bun" value="${esc(x.desc)}"${x.ill?'':' hidden'}>`
    :`<small>${esc(x.f.name)}</small>`}</div><button data-del="${i}" aria-label="הסר">✕</button></div>`).join('');
  document.querySelectorAll('.famill').forEach(e=>{e.hidden=!LOCAL;e.style.display=LOCAL?'':'none'});
  $('#famnote').textContent=!LOCAL?'בדפדפן הסרט נבנה מהתמונות ומהסרטונים. הדמויות המאוירות זמינות בתוכנה המותקנת.'
    :`האנשים בתמונות זזים רק כדמויות מאוירות, עד ${FAMMAX} תמונות. זה דורש ComfyUI פתוח ונמשך ברקע אחרי שהסרט מוכן לצפייה.`;
  $('#famgo').disabled=!vis('image')&&!vis('video');
}
function famAdd(list){
  for(const f of list){const t=mimeOf(f),kind=['image','video','audio'].find(k=>t.startsWith(k));if(!kind){toast('סוג קובץ לא נתמך: '+f.name);continue}
    if(kind==='audio')FAM.files=FAM.files.filter(x=>x.kind!=='audio');
    FAM.files.push({f,kind,url:kind==='image'?URL.createObjectURL(f):'',desc:'',ill:kind==='image'&&LOCAL&&FAM.files.filter(x=>x.ill).length<FAMMAX})}
  famRows();
}
$('#home').addEventListener('click',e=>{if(e.target.closest('[data-h="fam"]')){e.stopPropagation();modal('#home',false);famRows();modal('#fam',true)}},true);
$('#famx').onclick=()=>modal('#fam',false);
$('#famfile').onchange=e=>{famAdd([...e.target.files]);e.target.value=''};
$('#famdrop').ondragover=e=>e.preventDefault();$('#famdrop').ondrop=e=>{e.preventDefault();e.stopPropagation();famAdd([...e.dataTransfer.files])};
$('#famlist').onclick=e=>{const b=e.target.closest('[data-del]');if(b){FAM.files.splice(+b.dataset.del,1);famRows()}};
$('#famlist').oninput=e=>{const d=e.target.dataset;if(d.desc)FAM.files[+d.desc].desc=e.target.value;
  if(d.ill){if(e.target.checked&&FAM.files.filter(x=>x.ill).length>=FAMMAX){e.target.checked=false;toast(`אפשר עד ${FAMMAX} תמונות מאוירות בסרט`);return}FAM.files[+d.ill].ill=e.target.checked;famRows()}};
$('#famgo').onclick=()=>busy($('#famgo'),'בונה את הסרט…',famBuild);

async function famBuild(){
  if(AIB&&AIB.run)throw new Error('הנפשת AI עדיין רצה. עצרו אותה קודם');
  const files=FAM.files.slice(),t1=$('#famt1').value.trim(),t2=$('#famt2').value.trim(),asp=$('#famasp').value,sty=$('#famsty').value,mo=$('#fammo').value;
  setPlay(false);push();S={aspect:asp,clips:[]};sel=null;media.clear();idbClear();syncEls();setSize();
  const pics=[],vids=[];let song=null,bad=0;
  for(const x of files){const m=await addFile(x.f);if(x.kind==='audio')song=m;else if(!m||!m.w)bad++;else (x.kind==='image'?pics:vids).push({x,m})}
  if(!pics.length&&!vids.length)throw new Error('לא הצלחתי לפתוח את הקבצים. נסו JPG ו-MP4');
  const X=.5;let t=0;
  const add=(o,d)=>{const pv=S.clips.filter(c=>c.track==='v').pop();
    const c=mkClip(Object.assign({track:'v',start:+t.toFixed(3),dur:+d.toFixed(3),tin:'fade',tdur:X,look:'none'},o));
    // the previous picture stays under the fade; a video can only stay as long as it has footage
    if(pv)pv.dur=+(pv.dur+(pv.kind==='video'?clamp(media.get(pv.m).dur-pv.inP-pv.dur,0,X):X)).toFixed(3);
    S.clips.push(c);t+=d;return c};
  const text=(s,a,d,name)=>S.clips.push(mkClip(Object.assign({track:'t',kind:'text',start:+a.toFixed(3),dur:+d.toFixed(3),name},TEXTDEF,{text:s,font:'Frank Ruhl Libre',weight:700,size:asp==='16:9'?92:84,y:.3,anim:'rise'})));
  pics.forEach(({m},i)=>add({kind:'image',m:m.id,name:m.name,motion:i%2?'zoomout':'zoomin'},i?3:4));
  for(const {x,m} of pics)if(x.ill&&LOCAL)add({kind:'image',m:m.id,name:'🎨 דמויות מאוירות (בהכנה)',motion:'zoomin',fam:{id:'',sty,mo,desc:x.desc.trim()}},3);
  const tv=t;for(const {m} of vids)add({kind:'video',m:m.id,name:m.name},Math.min(m.dur,6));
  const D=t,last=S.clips.filter(c=>c.track==='v').pop();last.tout='fade';
  if(t1)text(t1,.4,Math.min(3.2,D-.5),'כותרת פתיחה');
  if(t2&&D>(t1?5:1))text(t2,Math.max(t1?3.8:.2,D-3),Math.min(2.8,D-(t1?3.8:.2)),'כותרת סיום');
  if(!song){const g=await makeMusic('warm',Math.ceil(D)+1);song=await addFile(new File([g.wav],'מוזיקה - סרט משפחתי.wav',{type:'audio/wav'}))}
  const end=Math.min(song.dur,D),cut=Math.min(tv,end),bed=(a,b,vol,fin,fout)=>{if(b-a>.3)S.clips.push(mkClip({track:'a',kind:'audio',m:song.id,start:+a.toFixed(3),inP:+a.toFixed(3),dur:+(b-a).toFixed(3),name:song.name,vol,fin,fout}))};
  // quieter under the real videos, so their own sound is heard
  if(vids.length){bed(0,cut,.8,.5,.3);bed(cut,end,.25,.3,1.2)}else bed(0,end,.8,.5,1.5);
  syncEls();setSize();renderAll();seek(0);modal('#fam',false);FAM.files.forEach(x=>x.url&&URL.revokeObjectURL(x.url));FAM.files=[];
  toast(bad?`הסרט מוכן. ${bad} קבצים לא נפתחו ולא נכנסו`:'הסרט המשפחתי מוכן לצפייה ולעריכה');famLoop();
}

function famBar(msg,act){
  let el=$('#famb');if(!msg){if(el)el.remove();return}
  if(!el){document.body.insertAdjacentHTML('beforeend','<div id="famb" role="status"><span></span><button></button></div>');el=$('#famb')}
  el.querySelector('span').textContent=msg;const b=el.querySelector('button');b.hidden=!act;if(act){b.textContent=act[0];b.onclick=act[1]}
}
async function famPhoto(m){const i=new Image();i.src=m.url;await i.decode();const k=Math.min(1,1600/Math.max(i.naturalWidth,i.naturalHeight)),c=mkCv(Math.round(i.naturalWidth*k),Math.round(i.naturalHeight*k));c.getContext('2d').drawImage(i,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.92)}
async function famSwap(c,file,video){
  const m=await addFile(await blobFile(await fetch('/api/illus/file?file='+encodeURIComponent(file)),video?'דמויות מאוירות.mp4':'איור.png').then(f=>video?f:new File([f],'איור.png',{type:'image/png'})));
  if(!m||!m.w)throw new Error('התוצאה לא נטענה');if(!S.clips.includes(c))return;
  if(video)Object.assign(c,{kind:'video',m:m.id,inP:0,speed:+clamp(m.dur/c.dur,.75,1).toFixed(3),motion:'none',vol:0,name:'🎨 דמויות מאוירות'});else c.m=m.id;
  els.delete(c.id);syncEls();renderAll();
}
async function famLoop(){
  if(FAM.run||!LOCAL)return;FAM.run=true;const J={'Content-Type':'application/json'},left=()=>S.clips.filter(c=>c.fam&&!c.fam.err);let ok=0;
  while(left().length){
    const c=left()[0],f=c.fam,n=left().length;
    try{
      if(!f.id){famBar('🎨 שולח את התמונה לסטודיו האיורים');const r=await post('/api/illus/make',JSON.stringify({img:await famPhoto(media.get(c.m)),style:f.sty,motion:f.mo,desc:f.desc,tall:S.aspect==='9:16'}),J);f.id=(await r.json()).id;save()}
      const r=await fetch('/api/illus/scene?id='+f.id,{cache:'no-store'});if(r.status===404)throw new Error('הסצנה נמחקה מהסטודיו');if(!r.ok)throw new Error('הסטודיו לא ענה');const s=await r.json();
      if(s.image&&s.image!==f.pic){await famSwap(c,s.image,false);f.pic=s.image;save()}
      if(s.clip){await famSwap(c,s.clip,true);delete c.fam;ok++;save();continue}
      if(s.need)famBar('🎨 חסר מודל. פתחו את הסטודיו ולחצו שם "הורד את המודלים והמשך לבד". הסרט יתעדכן לבד בסיום.',['פתח את הסטודיו',()=>$('#illb').click()]);
      else if(s.error)throw new Error(s.error);
      else{if(!s.status)await post('/api/illus/run',JSON.stringify({id:f.id}),J);famBar(`${s.image?'🎬 מנפיש את הדמויות המאוירות':'🎨 הופך את האנשים לדמויות מאוירות'} · נשארו ${n}. אפשר להמשיך לעבוד, זה יכול לקחת כמה דקות.`)}
    }catch(e){f.err=e.message||'ההנפשה נכשלה';save()}
    await wait(3000);
  }
  FAM.run=false;const er=S.clips.filter(c=>c.fam&&c.fam.err);
  if(er.length)famBar(`⚠ ${er.length} סצנות מאוירות לא הושלמו: ${er[0].fam.err}`,['נסה שוב',()=>{er.forEach(c=>delete c.fam.err);famBar('🎨 מנסה שוב');famLoop()}]);
  else{famBar('');if(ok)toast('✦ הדמויות המאוירות נכנסו לסרט')}
}
