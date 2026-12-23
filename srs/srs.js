/* =====================================================================
   Review SRS — kartu kosakata dengan penilaian Lupa / Ingat
   Penjadwalan: FSRS (library ts-fsrs, MIT) — Lupa = Again, Ingat = Good
   Data kanji: KANJIDIC © EDRDG (CC BY-SA 4.0), lewat kanji.js
   ===================================================================== */
(function(){
"use strict";
const MODES={r:{l:"Bacaan",ic:"🔤",q:"Bagaimana cara bacanya?",d:"Lihat kanji, ingat bacaannya"},
             m:{l:"Arti",ic:"💬",q:"Apa artinya?",d:"Lihat kata, ingat artinya"},
             c:{l:"Kalimat",ic:"🧩",q:"Kata apa yang hilang?",d:"Lengkapi kata dalam kalimat"}};
const ROLL_H=4, LEECH=4, LEARN_AHEAD=20*60e3, LOG_MAX=12000;
const KANJI_RE=/[\u4e00-\u9fff々]/;
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const reduce=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
const toast=(m,t)=>{ if(window.UX) UX.toast(m,t); };

/* ---------- waktu (zona waktu perangkat, hari berganti jam 04.00) ---------- */
function dayStart(t){ const d=new Date(t); if(d.getHours()<ROLL_H) d.setDate(d.getDate()-1); d.setHours(ROLL_H,0,0,0); return d.getTime(); }
function dayKey(t){ const d=new Date(dayStart(t)); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }
function cutoff(t){ const d=new Date(dayStart(t)); d.setDate(d.getDate()+1); return d.getTime(); }
function fmtIv(ms){ const m=Math.round(ms/60e3); if(m<1) return "<1 mnt"; if(m<60) return m+" mnt"; const h=Math.round(m/60); if(h<24) return h+" jam";
  const d=Math.round(ms/864e5); if(d<31) return d+" hari"; const mo=d/30.4; if(mo<12) return (Math.round(mo*10)/10+"").replace(".",",")+" bln"; return (Math.round(d/365*10)/10+"").replace(".",",")+" thn"; }
function fmtTime(t){ return new Date(t).toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit"}); }

/* ---------- penyimpanan ---------- */
function blank(){ return {v:1,cards:{},log:[],fail:{},day:{k:"",newN:{},revN:{},extra:{},seen:{}},set:{newPerDay:10,revPerDay:100,deck:"all",furi:true},notes:{},susp:{},cur:null}; }
function load(key){ try{ const o=JSON.parse(localStorage.getItem(key)); if(o&&o.v===1){ const b=blank(); return Object.assign(b,o,{set:Object.assign(b.set,o.set||{}),day:Object.assign(b.day,o.day||{})}); } }catch(e){} return blank(); }

/* ---------- kosakata ---------- */
function wordForms(w){ const base=String(w).replace(/[（(].*?[）)]/g,""); return base.split(/[・／/]/).map(x=>x.trim()).filter(Boolean); }
function hasKanji(s){ return KANJI_RE.test(s); }
function cloze(word){
  if(!word.ex) return null; const s=String(word.ex).replace(/[（）]/g,"");
  for(const f of wordForms(word.w)){
    let i=s.indexOf(f); if(i>=0) return [s.slice(0,i),f,s.slice(i+f.length),s];
    const stem=f.replace(/[ぁ-ん]+$/,""); if(stem.length>=1&&hasKanji(stem)&&stem!==f){ i=s.indexOf(stem); if(i>=0) return [s.slice(0,i),stem,s.slice(i+stem.length),s]; }
  }
  return null;
}
function modeOK(w,mode){ if(mode==="r") return hasKanji(w.w)&&!!w.r&&w.r!==w.w; if(mode==="c") return !!w._cl; return true; }

/* ===================================================================== */
const App={};
window.SRSApp=App;

App.summary=function(cfg){
  const ST=load(cfg.key), now=Date.now(), cut=cutoff(now), k=dayKey(now), same=ST.day.k===k;
  const words=deckWords(cfg,ST); const out={};
  for(const mode of Object.keys(MODES)){
    let due=0, lrn=0, seen=0;
    let bur=0; for(const w of words){ if(!modeOK(w,mode)) continue; const c=ST.cards[w.id+"|"+mode]; const sn=same&&ST.day.seen[w.id], b=!!sn&&sn.some(x=>x!==mode); if(!c){ if(b||ST.susp[w.id]) bur++; continue; } seen++;
      if(ST.susp[w.id]||(b&&c.state===2)) continue; if(c.state===2&&c.due<=cut) due++; else if((c.state===1||c.state===3)&&c.due<=cut) lrn++; }
    const total=words.filter(w=>modeOK(w,mode)).length;
    const lim=Math.max(0,ST.set.revPerDay+(same?(ST.day.extra[mode]||0)-(ST.day.revN[mode]||0):0));
    const newLeft=Math.max(0,ST.set.newPerDay-(same?(ST.day.newN[mode]||0):0));
    out[mode]={due:Math.min(due,lim),backlog:due,lrn,new:due?0:Math.min(newLeft,total-seen-bur),total};
  }
  return out;
};
function deckWords(cfg,ST){
  if(!cfg._words){ cfg._words=cfg.words(); cfg._words.forEach((w,i)=>{ w._i=i; w._cl=cloze(w); }); }
  const d=ST.set.deck; return (!cfg.decks||d==="all")?cfg._words:cfg._words.filter(w=>(w.tags||[w.tag]).includes(d));
}

App.open=async function(cfg){
  const root=document.createElement("div"); root.id="srs-app"; document.body.appendChild(root);
  document.body.classList.add("srsmode"); document.title="Review SRS — "+cfg.title;
  root.innerHTML=`<div class="srs-wrap"><div class="srs-top"><b>🧠 Review SRS · ${esc(cfg.title)}</b></div>
    <div class="srs-card"><span class="sk sk-line" style="width:30%"></span><span class="sk" style="height:70px;margin:30px auto;width:60%"></span><span class="sk sk-line short" style="margin:auto"></span></div>
    <div class="muted small" style="text-align:center;margin-top:10px">Memuat penjadwal…</div></div>`;
  try{ await loadScript(cfg.fsrsUrl); }
  catch(e){ root.querySelector(".srs-wrap").innerHTML=`<div class="srs-top"><b>🧠 Review SRS</b></div><div class="srs-card" style="text-align:center"><h3>Gagal memuat penjadwal</h3><p class="muted">Periksa koneksi internet, lalu muat ulang halaman.</p><button class="btn" onclick="location.reload()">Muat ulang</button></div>`; return; }
  start(cfg,root);
};
function loadScript(src){ return new Promise((res,rej)=>{ if(window.FSRS) return res(); const s=document.createElement("script"); s.src=src; s.onload=res; s.onerror=rej; document.head.appendChild(s); }); }

function start(cfg,root){
  const T=window.FSRS;
  let ST=load(cfg.key);
  const F=T.fsrs(T.generatorParameters({request_retention:0.9,enable_fuzz:true,enable_short_term:true,learning_steps:["1m","10m"],relearning_steps:["10m"],maximum_interval:3650}));
  let DATA=null, dataP=null;
  const getData=()=>dataP||(dataP=fetch(cfg.dataUrl).then(r=>{ if(!r.ok) throw 0; return r.json(); }).then(d=>{ DATA=d; return d; }).catch(()=>{ dataP=null; return null; }));
  let view="home", mode=["r","m","c"].includes(ST.cur&&ST.cur.mode)?ST.cur.mode:"r", cur=null, revealed=false, hinted=false, busy=false, lastWid=null, sessionN=0;

  const save=()=>{ try{ localStorage.setItem(cfg.key,JSON.stringify(ST)); }catch(e){ return false; } try{ if(window.onDojoSave) window.onDojoSave(); }catch(e){} return true; };
  const roll=()=>{ const k=dayKey(Date.now()); if(ST.day.k!==k) ST.day={k,newN:{},revN:{},extra:{},seen:{}}; };
  const words=()=>deckWords(cfg,ST);
  const byId=()=>cfg._byId||(cfg._byId=Object.fromEntries(cfg._words.map(w=>[w.id,w])));
  const W=id=>byId()[id];
  const meaning=w=>(ST.notes[w.id]&&ST.notes[w.id].m)||w.m;
  const toCard=o=>o?Object.assign({},o,{due:new Date(o.due),last_review:o.last_review?new Date(o.last_review):undefined}):T.createEmptyCard(new Date());
  const fromCard=c=>({due:+c.due,stability:c.stability,difficulty:c.difficulty,elapsed_days:c.elapsed_days,scheduled_days:c.scheduled_days,learning_steps:c.learning_steps,reps:c.reps,lapses:c.lapses,state:c.state,last_review:c.last_review?+c.last_review:null});
  const leech=w=>(ST.fail[w.id]||0)>=LEECH;
  const buried=(w,m)=>{ const s=ST.day.seen[w.id]; return !!s&&s.some(x=>x!==m); };

  function pools(m){
    roll(); const now=Date.now(), cut=cutoff(now), lrn=[], rev=[], fresh=[]; let bur=0;
    for(const w of words()){ if(!modeOK(w,m)||ST.susp[w.id]) continue; const c=ST.cards[w.id+"|"+m];
      if(!c){ if(!buried(w,m)) fresh.push(w); else bur++; continue; }
      if(c.state===1||c.state===3) lrn.push([w,c]);
      else if(c.state===2&&c.due<=cut){ if(!buried(w,m)) rev.push([w,c]); else bur++; } }
    lrn.sort((a,b)=>a[1].due-b[1].due); rev.sort((a,b)=>a[1].due-b[1].due);
    const revLeft=Math.max(0,ST.set.revPerDay+(ST.day.extra[m]||0)-(ST.day.revN[m]||0));
    const newLeft=Math.max(0,ST.set.newPerDay-(ST.day.newN[m]||0));
    return {lrn,rev,fresh,bur,revLeft,newLeft:rev.length?0:newLeft,now,lrnNow:lrn.filter(x=>x[1].due<=now)};
  }
  function counts(m){ const p=pools(m); const rv=Math.min(p.rev.length,p.revLeft); return {rev:rv,backlog:p.rev.length,lrn:p.lrn.length,lrnNow:p.lrnNow.length,fresh:Math.min(p.fresh.length,p.newLeft),freshAll:p.fresh.length,p}; }
  function pickNext(m){
    const p=pools(m); const avoid=x=>x[0].id===lastWid;
    const first=(arr)=>arr.find(x=>!avoid(x))||null;
    let x=first(p.lrnNow); if(x) return {w:x[0],c:x[1],kind:"lrn"};
    if(p.revLeft>0){ x=first(p.rev.slice(0,p.revLeft)); if(x) return {w:x[0],c:x[1],kind:"rev"}; }
    const revDone=p.rev.length===0;
    if(revDone&&p.newLeft>0){ const nw=p.fresh.find(w=>w.id!==lastWid); if(nw) return {w:nw,c:null,kind:"new"}; }
    if(p.lrnNow.length) return {w:p.lrnNow[0][0],c:p.lrnNow[0][1],kind:"lrn"};
    if(p.revLeft>0&&p.rev.length) return {w:p.rev[0][0],c:p.rev[0][1],kind:"rev"};
    if(revDone&&p.newLeft>0&&p.fresh.length) return {w:p.fresh[0],c:null,kind:"new"};
    const ahead=p.lrn.filter(x=>x[1].due-p.now<=LEARN_AHEAD);
    if(ahead.length) return {wait:ahead[0][1].due,w:ahead[0][0],c:ahead[0][1],kind:"lrn"};
    return null;
  }

  /* ---------------- tampilan beranda SRS ---------------- */
  function renderHome(){
    view="home"; roll();
    const cs={}; for(const m in MODES) cs[m]=counts(m);
    const c=cs[mode], total=c.rev+c.lrnNow+c.fresh, resume=ST.cur&&ST.cur.mode===mode;
    const st=stats();
    const hist=st.hist.map(([k,n])=>`<div class="srs-hb" title="${k}: ${n} review"><i style="height:${n?Math.max(4,Math.round(n/st.max*100)):0}%"></i></div>`).join("");
    const p=c.p, nextL=p.lrn.length?Math.min(...p.lrn.map(x=>x[1].due)):0;
    root.innerHTML=`<div class="srs-wrap srs-in">
      <div class="srs-top"><b>🧠 Review SRS · ${esc(cfg.title)}</b><button class="chip" data-a="close">← Kembali</button></div>
      <div class="srs-modes" role="tablist">${Object.entries(MODES).map(([k,o])=>{ const x=cs[k]; return `<button role="tab" aria-selected="${k===mode}" class="srs-mode ${k===mode?"on":""}" data-mode="${k}"><span class="ic">${o.ic}</span><b>${o.l}</b><small>${o.d}</small><span class="bd">${x.rev+x.lrnNow?`<em class="due">${x.rev+x.lrnNow} review</em>`:""}${x.fresh?`<em class="nw">${x.fresh} baru</em>`:""}${!(x.rev+x.lrnNow+x.fresh)?`<em class="ok">✓ beres</em>`:""}</span></button>`; }).join("")}</div>
      <div class="srs-hero">
        <div class="srs-nums">
          <div><b class="due">${c.rev+c.lrnNow}</b><span>Review jatuh tempo</span></div>
          <div><b class="nw">${c.fresh}</b><span>Kata baru hari ini</span></div>
          <div><b>${c.lrn}</b><span>Sedang belajar ulang</span></div>
        </div>
        ${c.backlog>c.rev&&c.rev===0&&c.backlog?`<div class="srs-note">✅ Jatah review hari ini sudah selesai. Masih ada <b>${c.backlog}</b> kartu tertunda — akan dibagi ke hari berikutnya. <button class="chip" data-a="more">＋20 review lagi</button></div>`:
          c.backlog>c.rev?`<div class="srs-note">📦 Ada <b>${c.backlog}</b> review tertunda (mungkin kamu sempat libur). Supaya ringan, hari ini cukup <b>${c.rev}</b> dulu; sisanya otomatis dibagi ke hari berikutnya. Kata baru ditahan dulu sampai tunggakan berkurang. <button class="chip" data-a="more">＋20 lagi hari ini</button></div>`:""}
        ${resume?`<div class="srs-note">⏸️ Sesi sebelumnya tersimpan. Tekan <b>Lanjutkan</b> untuk meneruskan — jawaban yang sudah dinilai tidak hilang.</div>`:""}
        <button class="btn btn-lg srs-go" data-a="start" ${total?"":"disabled"}>${total?(resume?"▶ Lanjutkan":"▶ Mulai belajar")+` · ${total} kartu`:"Tidak ada kartu untuk sekarang"}</button>
        ${!total&&nextL?`<div class="muted small" style="text-align:center;margin-top:8px">Kartu belajar ulang berikutnya muncul sekitar pukul ${fmtTime(nextL)}.</div>`:""}
        ${!total&&!nextL?`<div class="muted small" style="text-align:center;margin-top:8px">${p.bur&&!c.freshAll&&!c.backlog?`${p.bur} kata diistirahatkan hari ini karena sudah muncul di latihan lain (supaya jawabannya tidak bocor). Muncul lagi besok.`:c.freshAll?"Target kata baru hari ini sudah tercapai. Sampai besok! 🎉":"Semua kartu di latihan ini sudah dipelajari. 🎉"}</div>`:""}
      </div>
      <h3 class="srs-h">📈 Progres · ${MODES[mode].l}</h3>
      <div class="srs-stats">
        <div><b>${st.today}</b><span>Review hari ini</span></div>
        <div><b>${st.ret==null?"–":st.ret+"%"}</b><span>Tingkat ingat (30 hari)</span></div>
        <div><b>${st.learned}</b><span>Pernah dipelajari</span></div>
        <div><b>${st.strong}</b><span>Kuat (stabil ≥ 21 hari)</span></div>
        <div><b>${st.young}</b><span>Masih rapuh</span></div>
        <div><b>${st.hard.length}</b><span>Kata sulit</span></div>
      </div>
      <p class="muted small srs-exp">“Kuat” berarti sudah diingat berulang kali sampai jeda ulangnya minimal 21 hari — sekali benar belum dihitung dikuasai.</p>
      <div class="srs-hist" aria-label="Review 30 hari terakhir">${hist}</div><div class="srs-hl"><span>30 hari lalu</span><span>hari ini</span></div>
      ${st.hard.length?`<h3 class="srs-h">🔥 Kata sulit</h3><div class="srs-list">${st.hard.slice(0,12).map(w=>`<div><span class="jp"><b>${esc(w.w)}</b> ${esc(w.r!==w.w?w.r:"")}</span><span class="muted">${esc(meaning(w))}</span><em>${ST.fail[w.id]}× lupa</em></div>`).join("")}</div>`:""}
      ${st.susp.length?`<h3 class="srs-h">⏸️ Ditangguhkan</h3><div class="srs-list">${st.susp.map(w=>`<div><span class="jp"><b>${esc(w.w)}</b></span><span class="muted">${esc(meaning(w))}</span><button class="chip" data-unsusp="${esc(w.id)}">Aktifkan lagi</button></div>`).join("")}</div>`:""}
      <h3 class="srs-h">⚙️ Pengaturan</h3>
      <div class="srs-set">
        <label>Kata baru per hari <small>(tiap latihan)</small></label><div class="chips">${[5,10,15,20,30].map(n=>`<button class="chip ${ST.set.newPerDay===n?"on":""}" data-set="newPerDay" data-v="${n}">${n}</button>`).join("")}</div>
        <label>Batas review per hari <small>(target harian)</small></label><div class="chips">${[[50,"50"],[100,"100"],[200,"200"],[9999,"Tanpa batas"]].map(([n,l])=>`<button class="chip ${ST.set.revPerDay===n?"on":""}" data-set="revPerDay" data-v="${n}">${l}</button>`).join("")}</div>
        ${cfg.decks?`<label>Sumber kosakata</label><div class="chips">${cfg.decks.map(([k,l])=>`<button class="chip ${ST.set.deck===k?"on":""}" data-set="deck" data-v="${k}">${l}</button>`).join("")}</div>`:""}
      </div>
      <p class="muted small" style="margin-top:22px">Penjadwalan memakai FSRS (ts-fsrs). Hari belajar berganti pukul 04.00 waktu perangkatmu. Data kanji: KANJIDIC © EDRDG, CC BY-SA 4.0.</p>
    </div>`;
  }
  function stats(){
    const now=Date.now(), cut30=dayStart(now)-29*864e5, ws=words().filter(w=>modeOK(w,mode));
    let learned=0,strong=0,young=0; for(const w of ws){ const c=ST.cards[w.id+"|"+mode]; if(!c||!c.reps) continue; learned++; if(c.state===2&&c.stability>=21) strong++; else young++; }
    const days={}; for(let i=29;i>=0;i--) days[dayKey(dayStart(now)-i*864e5+3600e3)]=0;
    let rv=0, ok=0, today=0; const tk=dayKey(now);
    for(const [t,cid,r,ps] of ST.log){ if(t<cut30) continue; const k=dayKey(t); if(k in days) days[k]++; if(k===tk) today++;
      if(cid.endsWith("|"+mode)&&ps===2){ rv++; if(r===3) ok++; } }
    const hist=Object.entries(days), max=Math.max(1,...hist.map(x=>x[1]));
    const hard=cfg._words.filter(w=>(ST.fail[w.id]||0)>=LEECH&&!ST.susp[w.id]).sort((a,b)=>ST.fail[b.id]-ST.fail[a.id]);
    const susp=Object.keys(ST.susp).map(W).filter(Boolean);
    return {learned,strong,young,today,ret:rv>=5?Math.round(ok/rv*100):null,hist,max,hard,susp};
  }

  /* ---------------- kartu ---------------- */
  function furiHtml(s){
    const segs=DATA&&DATA.furi[s]; if(!segs||!ST.set.furi) return esc(s);
    let o="",p=0; for(const [i,n,r] of segs){ if(i<p) continue; o+=esc(s.slice(p,i))+`<ruby>${esc(s.slice(i,i+n))}<rt>${esc(r)}</rt></ruby>`; p=i+n; } return o+esc(s.slice(p));
  }
  function exBlock(w){
    if(!w.ex) return ""; const s=String(w.ex).replace(/[（）]/g,""), need=ST.set.furi&&!DATA;
    return `<div class="srs-ex"><div class="srs-exh"><span>Contoh kalimat</span><button class="chip ${ST.set.furi?"on":""}" data-a="furi" aria-pressed="${ST.set.furi}">ふりがな</button></div>
      <div class="jp srs-exs" data-s="${esc(s)}">${need?`<span class="sk sk-line"></span>`:hlWord(furiHtml(s),w)}</div>
      ${w.ext?`<div class="srs-ext">${esc(w.ext)}</div>`:cfg.translate?`<div class="srs-ext" data-tr="${esc(s)}"><button class="chip" data-a="tr">🇮🇩 Arti kalimat</button></div>`:""}</div>`;
  }
  function hlWord(html,w){ for(const f of wordForms(w.w)){ const e=esc(f); if(html.includes(e)) return html.replace(e,`<mark>${e}</mark>`); } return html; }
  function front(w){
    if(mode==="c"){ const [a,h,b]=w._cl; return `<div class="srs-cloze jp">${esc(a)}<span class="srs-blank">${"＿".repeat(Math.min(6,Math.max(2,h.length)))}</span>${esc(b)}</div><div class="srs-clue">Petunjuk arti: <b>${esc(meaning(w))}</b></div>`; }
    return `<div class="srs-word jp ${w.w.length>7?"long":""}">${esc(w.w)}</div>`;
  }
  function answer(w){
    const main = mode==="r"?`<div class="srs-ans-main jp">${esc(w.r)}</div><div class="srs-ans-sub">${esc(meaning(w))}</div>`
      : mode==="m"?`<div class="srs-ans-main">${esc(meaning(w))}</div><div class="srs-ans-sub jp">${esc(w.r!==w.w?w.r:"")}</div>`
      : `<div class="srs-ans-main jp">${esc(w._cl[1])}</div><div class="srs-ans-sub jp">${esc(w.w)}${w.r!==w.w?"（"+esc(w.r)+"）":""}</div>`;
    const note=ST.notes[w.id]&&ST.notes[w.id].n;
    return `<div class="srs-ans">${main}
      <button class="chip srs-say" data-a="say">🔊 Dengarkan</button>
      ${note?`<div class="srs-mnem">📝 ${esc(note)}</div>`:""}
      ${exBlock(w)}
      ${leech(w)?simBlock(w,true):""}</div>`;
  }
  function similar(w){
    const ks=[...w.w].filter(c=>KANJI_RE.test(c)), out=[];
    for(const x of cfg._words){ if(x.id===w.id||x.w===w.w) continue; if((x.r===w.r&&x.r)||ks.some(k=>x.w.includes(k))) out.push(x); if(out.length>=40) break; }
    out.sort((a,b)=>(b.r===w.r)-(a.r===w.r)); return out.slice(0,4);
  }
  function simBlock(w,open){ const s=similar(w); if(!s.length) return "";
    return `<div class="srs-sim"><div class="srs-simh">⚠️ Jangan tertukar dengan</div>${s.map(x=>`<div class="srs-simr"><span class="jp"><b>${esc(x.w)}</b> <small>${esc(x.r!==x.w?x.r:"")}</small></span><span>${esc(meaning(x))}${x.r===w.r?` <em>· bacaan sama</em>`:""}</span>${x.ex?`<span class="jp srs-simex">${esc(String(x.ex).replace(/[（）]/g,""))}</span>`:""}</div>`).join("")}<div class="muted small">Bandingkan artinya: kanji yang sama bisa membentuk kata dengan makna berbeda.</div></div>`; }
  function hintBlock(w){
    if(!DATA) return `<span class="sk sk-line"></span><span class="sk sk-line short"></span>`;
    const ks=[...new Set([...w.w].filter(c=>KANJI_RE.test(c)))];
    const kb=ks.map(c=>{ const d=DATA.kanji[c]; if(!d) return ""; return `<div class="srs-kb"><span class="jp k">${c}</span><span><b>${esc(d[3]||d[0])}</b>${d[3]?` <small class="muted">(${esc(d[0])})</small>`:` <small class="muted">(EN)</small>`}<br><small class="muted jp">${d[1]?"ON "+esc(d[1]):""}${d[2]?" · KUN "+esc(d[2]):""}</small></span></div>`; }).join("");
    const note=ST.notes[w.id]&&ST.notes[w.id].n;
    const extra=mode==="c"?[]:cfg._words.filter(x=>x.id!==w.id&&x.ex&&ks.some(k=>String(x.ex).includes(k))).slice(0,2);
    return `${kb?`<div class="srs-hs">🧱 Pecahan kanji</div>${kb}`:""}
      <div class="srs-hs">📝 Catatan pengingat</div>${note?`<div class="srs-mnem">${esc(note)}</div>`:`<div class="muted small">Belum ada. <button class="chip" data-a="edit">Tulis catatan</button></div>`}
      ${extra.length?`<div class="srs-hs">📚 Kalimat lain dengan kanji ini</div>${extra.map(x=>`<div class="jp srs-simex">${esc(String(x.ex).replace(/[（）]/g,""))}</div>`).join("")}`:""}
      ${simBlock(w)}
      <div class="srs-hintnote">Karena memakai petunjuk, nilai kartu ini dengan <b>Lupa</b>.</div>`;
  }
  function renderCard(anim){
    view="study"; const w=cur.w, c=cur.c, kind=cur.kind, cn=counts(mode);
    const tag=kind==="new"?`<span class="srs-tag nw">Baru</span>`:kind==="lrn"?`<span class="srs-tag lr">${c&&c.state===3?"Belajar ulang":"Sedang dipelajari"}</span>`:`<span class="srs-tag rv">Review</span>`;
    let iv={}; if(revealed){ const rec=F.repeat(toCard(c),new Date()); iv={a:fmtIv(rec[1].card.due-Date.now()),g:fmtIv(rec[3].card.due-Date.now())}; }
    root.innerHTML=`<div class="srs-wrap">
      <div class="srs-top"><button class="chip" data-a="home" aria-label="Kembali">←</button>
        <span class="srs-left"><em class="due">${cn.rev+cn.lrnNow}</em> review · <em class="nw">${cn.fresh}</em> baru</span>
        <span class="srs-saved" id="srs-saved" aria-live="polite"></span>
        <div class="srs-menu"><button class="chip" data-a="menu" aria-haspopup="true" aria-expanded="false" aria-label="Menu kartu">⋯</button>
          <div class="srs-pop" hidden><button data-a="edit">✏️ Edit arti / catatan</button><button data-a="susp">⏸️ Tangguhkan kata ini</button></div></div></div>
      <div class="srs-card ${anim?"srs-enter":""}">
        <div class="srs-meta">${tag}<span class="srs-tag md">${MODES[mode].ic} ${MODES[mode].l}</span>${leech(w)?`<span class="srs-tag hd">🔥 Sering lupa</span>`:""}</div>
        ${front(w)}
        <div class="srs-q">${MODES[mode].q}</div>
        ${revealed?answer(w):""}
        ${!revealed?`<div class="srs-hint ${hinted?"open":""}">${hinted?hintBlock(w):`<button class="chip ${leech(w)?"pulse":""}" data-a="hint">💡 Butuh petunjuk?</button>`}</div>`:""}
      </div>
      <div class="srs-bar">${!revealed?`<button class="btn btn-lg srs-reveal" data-a="reveal">Lihat jawaban <small>Spasi</small></button>`:
        `<button class="srs-g again" data-g="1"><span class="gi" aria-hidden="true">✕</span><span class="gl"><b>Lupa</b><small>salah / perlu petunjuk</small></span><span class="gt">${iv.a}</span></button>
         <button class="srs-g good" data-g="3" ${hinted?"disabled title=\"Sudah memakai petunjuk\"":""}><span class="gi" aria-hidden="true">✓</span><span class="gl"><b>Ingat</b><small>${hinted?"pakai petunjuk = Lupa":"benar sebelum dibuka"}</small></span><span class="gt">${iv.g}</span></button>`}</div>
    </div>`;
    if(revealed && ST.set.furi && w.ex && !DATA) getData().then(()=>{ if(cur&&cur.w===w&&revealed) refreshEx(); });
    if(hinted && !DATA) getData().then(()=>{ if(cur&&cur.w===w) renderCard(false); });
  }
  function refreshEx(){ const el=root.querySelector(".srs-exs"); if(el&&cur) el.innerHTML=hlWord(furiHtml(el.dataset.s),cur.w); }
  function persistCur(){ ST.cur=cur?{mode,id:cur.w.id,revealed,hinted}:null; save(); }

  function nextCard(anim){
    if(ST.cur&&ST.cur.mode===mode&&!cur){ const w=W(ST.cur.id), cid=ST.cur.id+"|"+mode;
      if(w&&modeOK(w,mode)&&!ST.susp[w.id]){ const c=ST.cards[cid]; const ok=!c||(c.state!==2)||c.due<=cutoff(Date.now());
        if(ok){ cur={w,c:c||null,kind:!c?"new":c.state===2?"rev":"lrn"}; revealed=!!ST.cur.revealed; hinted=!!ST.cur.hinted; renderCard(anim); return; } } }
    cur=null; revealed=false; hinted=false; clearTimeout(waitT); const n=pickNext(mode);
    if(n&&n.wait&&!forceAhead){ renderWait(n); return; } forceAhead=false;
    if(!n){ ST.cur=null; save(); toast(sessionN?`Sesi selesai · ${sessionN} kartu dinilai`:"Tidak ada kartu untuk sekarang","ok"); renderHome(); return; }
    cur=n; persistCur(); renderCard(anim);
  }
  let waitT=0, forceAhead=false;
  function renderWait(n){
    view="wait"; ST.cur=null; save();
    const tick=()=>{ const ms=n.wait-Date.now(); const el=root.querySelector("#srs-wait-t"); if(ms<=0){ nextCard(true); return; } if(el) el.textContent=fmtIv(ms); waitT=setTimeout(tick,Math.min(30e3,ms)); };
    root.innerHTML=`<div class="srs-wrap srs-in"><div class="srs-top"><button class="chip" data-a="home" aria-label="Kembali">←</button><span class="srs-saved show" id="srs-saved"></span></div>
      <div class="srs-card" style="justify-content:center"><div style="font-size:44px">⏳</div><h3 style="margin:10px 0 6px">Istirahat sebentar</h3>
      <p class="muted" style="max-width:420px">Semua kartu untuk sekarang sudah dinilai. Kartu yang sedang dipelajari muncul lagi dalam <b id="srs-wait-t">${fmtIv(n.wait-Date.now())}</b> — jeda ini membantu ingatan menempel. Halaman ini otomatis lanjut.</p>
      <div class="row" style="justify-content:center;gap:10px;margin-top:8px"><button class="btn" data-a="ahead">Ulang sekarang</button><button class="btn ghost" data-a="home">Selesai dulu</button></div></div></div>`;
    tick(); }
  function grade(r){
    if(busy||!cur||!revealed) return; if(r===3&&hinted) return; busy=true;
    root.querySelectorAll("[data-g]").forEach(b=>b.disabled=true);
    roll(); const w=cur.w, cid=w.id+"|"+mode, prev=ST.cards[cid], now=new Date();
    const res=F.next(toCard(prev),now,r===1?T.Rating.Again:T.Rating.Good);
    const before=JSON.stringify(ST);
    ST.cards[cid]=fromCard(res.card);
    ST.log.push([+now,cid,r,prev?prev.state:0,res.log.elapsed_days]); if(ST.log.length>LOG_MAX) ST.log.splice(0,ST.log.length-LOG_MAX);
    if(!prev) ST.day.newN[mode]=(ST.day.newN[mode]||0)+1; else if(prev.state===2) ST.day.revN[mode]=(ST.day.revN[mode]||0)+1;
    const s=ST.day.seen[w.id]||(ST.day.seen[w.id]=[]); if(!s.includes(mode)) s.push(mode);
    if(r===1) ST.fail[w.id]=(ST.fail[w.id]||0)+1;
    ST.cur=null;
    if(!save()){ ST=JSON.parse(before); busy=false; toast("Gagal menyimpan — penyimpanan browser penuh?","err"); root.querySelectorAll("[data-g]").forEach(b=>b.disabled=false); return; }
    sessionN++; lastWid=w.id;
    const due=+res.card.due-Date.now(), msg=`✓ Tersimpan · muncul lagi ${fmtIv(due)}`;
    if(r===1&&(ST.fail[w.id]===LEECH)) toast("🔥 Kata ini sering terlupa — coba buka petunjuk & catatan pengingat","info");
    const card=root.querySelector(".srs-card"); if(card&&!reduce()) card.classList.add(r===1?"srs-out-l":"srs-out-r");
    setTimeout(()=>{ cur=null; nextCard(true); busy=false; const sv=root.querySelector("#srs-saved"); if(sv){ sv.textContent=msg; sv.classList.add("show"); setTimeout(()=>sv.classList.remove("show"),1800); } },reduce()?0:170);
  }
  function reveal(){ if(!cur||revealed||busy) return; revealed=true; persistCur(); renderCard(false); const a=root.querySelector(".srs-ans"); if(a) a.classList.add("srs-reveal-in"); const g=root.querySelector(".srs-g.good:not([disabled])")||root.querySelector(".srs-g.again"); if(g) g.focus({preventScroll:true}); }
  function editModal(){
    const w=cur&&cur.w; if(!w) return; const n=ST.notes[w.id]||{};
    const m=document.createElement("div"); m.className="ux-modal"; m.setAttribute("role","dialog"); m.setAttribute("aria-modal","true");
    m.innerHTML=`<div class="box"><h3>Edit kartu <span class="jp">${esc(w.w)}</span></h3>
      <label class="srs-fl">Arti (bahasa Indonesia)<input id="srs-em" value="${esc(n.m||w.m)}"></label>
      <label class="srs-fl">Catatan pengingat / mnemonik<textarea id="srs-en" rows="3" placeholder="Contoh: 融通 → ‘uang mengalir’ = luwes">${esc(n.n||"")}</textarea></label>
      <div class="acts2"><button class="btn ghost" data-x="0">Batal</button><button class="btn" data-x="1">Simpan</button></div></div>`;
    const close=()=>{ m.classList.add("out"); setTimeout(()=>m.remove(),reduce()?0:170); document.removeEventListener("keydown",key); };
    const key=e=>{ if(e.key==="Escape") close(); };
    m.addEventListener("click",e=>{ if(e.target===m) return close(); const b=e.target.closest("[data-x]"); if(!b) return;
      if(b.dataset.x==="1"){ const mm=m.querySelector("#srs-em").value.trim(), nn=m.querySelector("#srs-en").value.trim();
        const o={}; if(mm&&mm!==w.m) o.m=mm; if(nn) o.n=nn; if(Object.keys(o).length) ST.notes[w.id]=o; else delete ST.notes[w.id];
        if(save()){ toast("Kartu diperbarui"); renderCard(false); } else toast("Gagal menyimpan","err"); }
      close(); });
    document.addEventListener("keydown",key); document.body.appendChild(m); m.querySelector("#srs-em").focus();
  }
  async function suspend(){
    const w=cur&&cur.w; if(!w) return;
    if(!(await UX.confirm({title:"Tangguhkan kata ini?",text:`“${w.w}” tidak akan muncul di semua latihan sampai kamu mengaktifkannya lagi di halaman Progres. Riwayat belajarnya tetap disimpan.`,ok:"Tangguhkan"}))) return;
    ST.susp[w.id]=1; ST.cur=null; save(); toast("Kata ditangguhkan"); lastWid=w.id; cur=null; nextCard(true);
  }

  /* ---------------- event ---------------- */
  root.addEventListener("click",async e=>{
    const md=e.target.closest("[data-mode]"); if(md){ mode=md.dataset.mode; renderHome(); return; }
    const st=e.target.closest("[data-set]"); if(st){ const k=st.dataset.set, v=k==="deck"?st.dataset.v:+st.dataset.v; ST.set[k]=v; save(); toast("Pengaturan disimpan"); renderHome(); return; }
    const us=e.target.closest("[data-unsusp]"); if(us){ delete ST.susp[us.dataset.unsusp]; save(); toast("Kata diaktifkan lagi"); renderHome(); return; }
    const g=e.target.closest("[data-g]"); if(g){ grade(+g.dataset.g); return; }
    const a=e.target.closest("[data-a]"); if(!a) { const pop=root.querySelector(".srs-pop:not([hidden])"); if(pop) toggleMenu(false); return; }
    switch(a.dataset.a){
      case "close": goBack(cfg.home); break;
      case "start": sessionN=0; lastWid=null; cur=null; nextCard(true); break;
      case "home": cur=null; clearTimeout(waitT); renderHome(); break;
      case "ahead": forceAhead=true; cur=null; nextCard(true); break;
      case "more": roll(); ST.day.extra[mode]=(ST.day.extra[mode]||0)+20; save(); toast("+20 review untuk hari ini"); renderHome(); break;
      case "reveal": reveal(); break;
      case "hint": hinted=true; persistCur(); getData(); renderCard(false); { const h=root.querySelector(".srs-hint"); if(h) h.classList.add("srs-reveal-in"); } break;
      case "say": cfg.say(mode==="c"?cur.w._cl[1]:cur.w.w); break;
      case "furi": ST.set.furi=!ST.set.furi; save(); a.classList.toggle("on",ST.set.furi); a.setAttribute("aria-pressed",ST.set.furi);
        if(ST.set.furi&&!DATA){ const el=root.querySelector(".srs-exs"); if(el) el.innerHTML='<span class="sk sk-line"></span>'; await getData(); } refreshEx(); break;
      case "tr": { const box=a.closest("[data-tr]"); box.innerHTML='<span class="sk sk-line"></span>';
        try{ const t=await cfg.translate(box.dataset.tr); box.textContent=t+" · terjemahan otomatis"; }catch(err){ box.innerHTML='<span class="muted">Gagal memuat terjemahan (offline?).</span>'; } } break;
      case "menu": toggleMenu(); break;
      case "edit": toggleMenu(false); editModal(); break;
      case "susp": toggleMenu(false); suspend(); break;
    }
  });
  function toggleMenu(force){ const pop=root.querySelector(".srs-pop"), b=root.querySelector('[data-a="menu"]'); if(!pop) return;
    const open=force===undefined?pop.hidden:force; if(open){ pop.hidden=false; pop.classList.remove("out"); } else if(!pop.hidden){ pop.classList.add("out"); setTimeout(()=>{ pop.hidden=true; pop.classList.remove("out"); },reduce()?0:150); }
    if(b) b.setAttribute("aria-expanded",open); }
  document.addEventListener("keydown",e=>{
    if(view!=="study"||document.querySelector(".ux-modal")||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if((e.key===" "||e.key==="Enter")&&!revealed){ e.preventDefault(); reveal(); }
    else if(revealed&&(e.key==="1")){ e.preventDefault(); grade(1); }
    else if(revealed&&(e.key==="2")){ e.preventDefault(); grade(3); }
  });
  App.reload=()=>{ ST=load(cfg.key); if(view==="home") renderHome(); }; // data berubah dari tab/perangkat lain: pakai yang terbaru supaya tidak tertimpa
  window.addEventListener("storage",e=>{ if(e.key===cfg.key) App.reload(); });
  App._debug={get ST(){return ST;},F,pools,pickNext,grade,reveal};
  if(ST.cur&&ST.cur.mode===mode){ renderHome(); } else renderHome();
  getData();
}
})();
