/* Simulasi ujian TG2: 40 soal berwaktu, pembahasan baru muncul setelah selesai.
   Data: localStorage "tg2_sim_v1" = {cur:ujian yang sedang berjalan|null, hist:[{t,p,q?,a,n,ok,sec,lim,to}]}
   Soal ditulis "paket-nomor" (mis. "8A-12"). a = {indeks soal: pilihan}.
   Waktu berhenti saat halaman ditutup, layar terkunci, atau pindah aplikasi; jawaban latihan paket tidak ikut berubah. */
(function(){
"use strict";
const SK="tg2_sim_v1", PASS=.6, SAFE=.65, LIMITS=[[110,"110 menit","seperti ujian asli"],[60,"60 menit","latihan cepat"]], MAXH=30;
const load=()=>{ try{ const o=JSON.parse(localStorage.getItem(SK)); if(o&&typeof o==="object") return {cur:o.cur||null,hist:Array.isArray(o.hist)?o.hist:[]}; }catch(e){} return {cur:null,hist:[]}; };
let D=load(), last=0, timer=0, lim=110, view="home", res=null, filt="all", warned=false;
const store=sync=>{ try{ localStorage.setItem(SK,JSON.stringify(D)); }catch(e){ note("Jawaban gagal disimpan (penyimpanan penuh)"); } if(sync&&window.onDojoSave) onDojoSave(); };
const box=()=>document.getElementById("sim-box");
const IX={}; const Q=ref=>{ if(!IX[ref]){ const [p,n]=ref.split("-"); IX[ref]=(PKGDATA[p]||[]).find(q=>q.n===+n)||null; } return IX[ref]; };
const refs=x=>x.q||PKGDATA[x.p].map(q=>x.p+"-"+q.n);
const title=p=>p==="mix"?"Acak dari semua paket":(PKGS.find(x=>x.id===p)||{title:p}).title;
const clock=s=>{ s=Math.max(0,Math.ceil(s)); const h=Math.floor(s/3600), m=Math.floor(s/60)%60; return (h?h+":":"")+String(m).padStart(2,"0")+":"+String(s%60).padStart(2,"0"); };
const dur=s=>{ const m=Math.round(s/60); return m<1?"&lt;1 mnt":m>=60?`${Math.floor(m/60)} jam ${m%60} mnt`:`${m} mnt`; };
const when=t=>new Date(t).toLocaleString("id-ID",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
const verdict=h=>{ const r=h.ok/h.n; return r>=SAFE?["ok","Lulus 🎉"]:r>=PASS?["ok","Lulus tipis"]:["ng","Belum lulus"]; };
function note(t){ let e=document.getElementById("sim-note"); if(!e){ e=document.createElement("div"); e.id="sim-note"; e.setAttribute("role","status"); document.body.appendChild(e); } e.textContent=t; e.classList.add("on"); clearTimeout(note.t); note.t=setTimeout(()=>e.classList.remove("on"),4000); }
function ask(o){ return new Promise(done=>{ const d=document.createElement("dialog"); d.className="sim-dlg";
  d.innerHTML=`<h3>${o.t}</h3><p>${o.b}</p><div class="row"><button class="btn ghost" data-v="">${o.no}</button><button class="btn" data-v="1">${o.yes}</button></div>`;
  const end=v=>{ d.close(); d.remove(); done(v); };
  d.addEventListener("cancel",e=>{ e.preventDefault(); end(false); }); d.addEventListener("click",e=>{ const b=e.target.closest("[data-v]"); if(b) end(!!b.dataset.v); });
  document.body.appendChild(d); d.showModal(); }); }
const setHash=(h,push)=>{ if(location.hash==="#"+h) return; history[push?"pushState":"replaceState"](null,"","#"+h); };
const solo=on=>["qsolo","simrun"].forEach(c=>document.body.classList.toggle(c,on));

/* ---------- pilih ujian ---------- */
function home(){
  view="home"; res=null; stop(); solo(false);
  const best={}; D.hist.forEach(h=>{ if(!best[h.p]||h.ok/h.n>best[h.p].ok/best[h.p].n) best[h.p]=h; });
  const c=D.cur, card=(id,name,sub)=>`<button class="pkg" data-sim="${id}"><b class="jp">${name}</b><span>${best[id]?`${verdict(best[id])[0]==="ok"?"✅":"▫️"} Terbaik ${best[id].ok}/${best[id].n}`:sub}</span></button>`;
  box().innerHTML=`<h2>⏱️ Simulasi Ujian</h2>
    <p class="muted small" style="margin-top:-8px">40 soal pilihan ganda, dengan waktu. Kunci dan pembahasan baru muncul setelah selesai. Lulus kalau benar sekitar 60% (24 soal).</p>
    ${c?`<div class="card sim-cont"><div><b>⏸️ Ujian belum selesai</b><div class="muted small"><span class="jp">${title(c.p)}</span> · ${Object.keys(c.a).length}/${refs(c).length} dijawab · sisa ${clock(c.left)}</div></div><div class="row"><button class="btn ghost" id="sim-drop">Hapus</button><button class="btn" id="sim-go">▶ Lanjutkan</button></div></div>`:""}
    <div class="sim-lbl">Waktu</div><div class="chips">${LIMITS.map(([v,l,d])=>`<button class="chip ${v===lim?"on":""}" data-lim="${v}" aria-pressed="${v===lim}">${l} · ${d}</button>`).join("")}</div>
    <div class="sim-lbl">Pilih soal untuk mulai</div>
    <div class="pkg-grid">${card("mix","🎲 Acak semua paket","40 dari 1.000 soal")}${PKGS.map(p=>card(p.id,p.title,"40 soal")).join("")}</div>
    ${D.hist.length?`<div class="sim-lbl">Riwayat</div><div class="sim-hist">${[...D.hist].reverse().map(h=>{ const v=verdict(h); return `<button data-res="${h.t}"><span><b class="jp">${title(h.p)}</b><small>${when(h.t)} · ${dur(h.sec)}</small></span><span class="sim-tag ${v[0]}">${h.ok}/${h.n} · ${v[1]}</span></button>`; }).join("")}</div>`:""}`;
}
async function begin(p){
  if(D.cur&&!(await ask({t:"Mulai ujian baru?",b:"Ujian yang belum selesai akan dihapus.",no:"Batal",yes:"Mulai baru"}))) return;
  const o={p,a:{},f:[],i:0,lim:lim*60,left:lim*60};
  if(p==="mix"){ const all=PKGS.flatMap(x=>(PKGDATA[x.id]||[]).map(q=>x.id+"-"+q.n)), seen=new Set(), pick=[];
    while(pick.length<40&&all.length){ const r=all.splice(Math.floor(Math.random()*all.length),1)[0], k=Q(r).jp; if(!seen.has(k)){ seen.add(k); pick.push(r); } } o.q=pick; }
  D.cur=o; store(); run(true);
}

/* ---------- ujian berjalan ---------- */
function run(push){
  if(!D.cur) return home(); view="run"; warned=D.cur.left<=600; setHash("sim/run",push); solo(true); draw(); scrollTo({top:0,behavior:"instant"}); start();
}
function start(){ stop(); if(document.visibilityState==="visible"){ last=Date.now(); timer=setInterval(tick,250); } }
function stop(){ if(timer){ clearInterval(timer); timer=0; } }
function tick(){ const c=D.cur; if(view!=="run"||!c) return stop(); const now=Date.now(), dt=(now-last)/1000; last=now;
  const sec=Math.ceil(c.left); if(dt<5) c.left=Math.max(0,c.left-dt); // lebih dari 5 detik = perangkat tidur → tidak dihitung
  if(c.left<=0) return finish(true);
  if(Math.ceil(c.left)!==sec){ const t=document.getElementById("sim-clock"); if(t){ t.textContent=clock(c.left); t.parentNode.classList.toggle("low",c.left<=600); }
    if(!warned&&c.left<=600){ warned=true; note("⏰ Sisa 10 menit"); } if(sec%5===0) store(); } }
function draw(){
  const c=D.cur, R=refs(c), n=R.length, q=Q(R[c.i]), ans=c.a[c.i], done=Object.keys(c.a).length, fl=c.f.includes(c.i);
  box().innerHTML=`<div class="sim-top"><div class="sim-time ${c.left<=600?"low":""}"><small>Sisa waktu</small><b id="sim-clock" role="timer">${clock(c.left)}</b></div>
      <div class="sim-mid"><span>${done}/${n} dijawab</span><div class="prog"><span style="width:${done/n*100}%"></span></div></div>
      <div class="sim-act"><button class="btn ghost" id="sim-exit">Jeda</button><button class="btn" id="sim-done">Selesai</button></div></div>
    <div class="qc ${S.set.furi?"":"nofuri"}"><div class="qn"><b>Soal ${c.i+1} <span class="muted">dari ${n}</span></b><span class="sim-tools"><button class="chip ${S.set.furi?"on":""}" id="sim-furi" aria-pressed="${!!S.set.furi}">ふりがな</button><button class="chip ${fl?"on":""}" id="sim-flag" aria-pressed="${fl}">🚩 Ragu</button></span></div>
      <div class="qjp jp">${q.jp}</div>
      <div class="qopts" role="radiogroup" aria-label="Pilihan jawaban">${q.o.map((o,i)=>`<button class="qo ${ans===i?"sel":""}" role="radio" aria-checked="${ans===i}" data-pick="${i}"><span class="k">${KANA[i]}</span><span><span class="qo-jp jp">${o[0]}</span></span></button>`).join("")}</div></div>
    <div class="sim-nav"><button class="btn ghost" id="sim-prev" ${c.i?"":"disabled"}>← Sebelumnya</button><button class="btn" id="sim-next">${c.i<n-1?"Berikutnya →":"Selesai ✓"}</button></div>
    <div class="sim-map" aria-label="Daftar soal">${R.map((r,i)=>`<button data-jump="${i}" class="${c.a[i]!==undefined?"a":""} ${c.f.includes(i)?"f":""} ${i===c.i?"cur":""}" aria-label="Soal ${i+1}${c.a[i]!==undefined?", sudah dijawab":", belum dijawab"}${c.f.includes(i)?", ragu":""}" ${i===c.i?'aria-current="true"':""}>${i+1}</button>`).join("")}</div>
    <div class="sim-leg"><span><i class="a"></i>Dijawab</span><span><i></i>Belum</span><span><i class="f"></i>Ragu</span></div>`;
}
function to(i){ const c=D.cur, n=refs(c).length; if(i<0||i>=n) return; c.i=i; store(); draw(); scrollTo({top:0,behavior:"instant"}); }
async function submit(){ const c=D.cur, n=refs(c).length, e=n-Object.keys(c.a).length, f=c.f.length;
  const ok=await ask({t:"Selesaikan ujian?",b:(e?`Masih ada <b>${e} soal belum dijawab</b>${f?` dan ${f} soal bertanda ragu`:""}.`:f?`Semua sudah dijawab, tetapi ${f} soal masih bertanda ragu.`:"Semua soal sudah dijawab.")+" Setelah selesai, jawaban tidak bisa diubah.",no:"Kembali ke soal",yes:"Selesai & lihat hasil"});
  if(ok&&view==="run") finish(false); }
function finish(timeout){ const c=D.cur; stop(); if(!c) return; const R=refs(c); let ok=0; R.forEach((r,i)=>{ if(c.a[i]!==undefined&&isOK(Q(r),c.a[i])) ok++; });
  const h={t:Date.now(),p:c.p,a:c.a,f:c.f,n:R.length,ok,sec:Math.round(c.lim-c.left),lim:c.lim}; if(c.q) h.q=c.q; if(timeout) h.to=1;
  D.hist=[...D.hist,h].slice(-MAXH); D.cur=null; store(true); document.querySelectorAll(".sim-dlg").forEach(x=>{ x.close(); x.remove(); }); setHash("sim/"+h.t); result(h); }
function leave(){ stop(); store(); setHash("sim"); home(); scrollTo({top:0,behavior:"instant"}); }

/* ---------- hasil & pembahasan ---------- */
function result(h){
  view="result"; res=h; filt=h.ok<h.n?"bad":"all"; stop(); solo(true); drawRes(); scrollTo({top:0,behavior:"instant"});
}
function drawRes(){
  const h=res, R=refs(h), v=verdict(h), empty=h.n-Object.keys(h.a).length, pct=Math.round(h.ok/h.n*100);
  const st=i=>h.a[i]===undefined?"no":isOK(Q(R[i]),h.a[i])?"ok":"ng", F={all:["Semua",()=>true],bad:["Salah & kosong",i=>st(i)!=="ok"],flag:["🚩 Ragu",i=>(h.f||[]).includes(i)]};
  const cnt=k=>R.filter((r,i)=>F[k][1](i)).length;
  const list=R.map((r,i)=>[r,i]).filter(([r,i])=>F[filt][1](i));
  box().innerHTML=`<div class="qs-bar"><b>⏱️ Hasil simulasi</b><button class="chip" id="sim-back">← Kembali</button></div>
    <div class="card sim-res"><div class="muted"><span class="jp">${title(h.p)}</span> · ${when(h.t)}</div><div class="result-big">${h.ok} / ${h.n}</div>
      <div class="sim-ver ${v[0]}">${pct}% · ${v[1]}</div>
      <div class="muted small">${h.to?"⏰ Waktu habis. ":""}${v[0]==="ng"?`Kurang ${Math.ceil(h.n*PASS)-h.ok} soal lagi untuk mencapai 60%.`:pct<65?"Sudah di atas 60%, tetapi targetkan 65% supaya aman.":"Sudah melewati target aman 65%."}</div>
      <div class="sim-nums"><div><b>${h.ok}</b><span>Benar</span></div><div><b>${h.n-h.ok-empty}</b><span>Salah</span></div><div><b>${empty}</b><span>Kosong</span></div><div><b>${dur(h.sec)}</b><span>Waktu dipakai</span></div></div>
      <button class="btn" id="sim-again">${h.p==="mix"?"🎲 Acak soal baru":"↺ Ulangi paket ini"}</button></div>
    <div class="sim-lbl">Pembahasan</div>
    <div class="chips" style="margin-bottom:12px">${Object.keys(F).filter(k=>k==="all"||cnt(k)).map(k=>`<button class="chip ${k===filt?"on":""}" data-filt="${k}" aria-pressed="${k===filt}">${F[k][0]} (${cnt(k)})</button>`).join("")}<button class="chip ${S.set.furi?"on":""}" id="sim-furi" aria-pressed="${!!S.set.furi}">ふりがな</button><button class="chip ${S.set.tr?"on":""}" id="sim-tr" aria-pressed="${!!S.set.tr}">🇮🇩 Terjemahan</button></div>
    <div class="${S.set.furi?"":"nofuri"} ${S.set.tr?"":"hide-tr"}">${list.map(([r,i])=>{ const q=Q(r), a=h.a[i], s=st(i);
      return `<div class="qc ${s==="ok"?"ok":"ng"}"><div class="qn"><b>Soal ${i+1}${h.q?` <span class="muted">· paket ${r.split("-")[0]} no. ${r.split("-")[1]}</span>`:""}</b><button class="tbtn" data-one>🇮🇩 Terjemahan</button></div>
        <div class="qjp jp">${q.jp}</div><div class="qid">${escH(q.id)}</div>
        <div class="qopts">${q.o.map((o,j)=>`<button class="qo ${isOK(q,j)?"ok":j===a?"ng":""}" disabled><span class="k">${KANA[j]}</span><span><span class="qo-jp jp">${o[0]}</span><span class="qo-id">${escH(o[1])}</span></span></button>`).join("")}</div>
        <div class="qex"><b>${s==="ok"?"✅ Benar!":s==="no"?"⬜ Tidak dijawab. Jawaban: "+KANA[q.a]:"❌ Jawabanmu "+KANA[a]+". Jawaban benar: "+KANA[q.a]}</b><div class="qkey">🔑 Kunci jawaban: <b>${KANA[q.a]}</b> (${escH(q.k||q.o[q.a][1])})</div><div style="margin-top:4px">${escH(q.e)}</div>${q.c===0?'<div class="qwarn">Kunci jawaban ini dari pembahasan kami dan belum dicocokkan dengan kunci resmi.</div>':""}</div></div>`; }).join("")}</div>`;
}

/* ---------- kejadian ---------- */
box().addEventListener("click",async e=>{
  const b=e.target.closest("button"); if(!b||b.disabled) return; const d=b.dataset, c=D.cur;
  if(d.sim) return begin(d.sim); if(d.lim){ lim=+d.lim; return home(); }
  if(d.res){ const h=D.hist.find(x=>x.t===+d.res); if(h){ setHash("sim/"+h.t,true); result(h); } return; }
  if(d.pick!==undefined){ c.a[c.i]=+d.pick; store(); const y=scrollY; draw(); scrollTo({top:y,behavior:"instant"}); const s=box().querySelector(".qo.sel"); if(s) s.focus({preventScroll:true}); return; }
  if(d.jump!==undefined) return to(+d.jump); if(d.filt){ filt=d.filt; return keep(); }
  if(d.one!==undefined) return b.closest(".qc").classList.toggle("show-tr");
  switch(b.id){
    case "sim-go": return run(true);
    case "sim-drop": if(await ask({t:"Hapus ujian ini?",b:"Jawaban ujian yang belum selesai akan hilang.",no:"Batal",yes:"Hapus"})){ D.cur=null; store(); home(); } return;
    case "sim-exit": return leave(); case "sim-done": return submit(); case "sim-back": setHash("sim"); home(); return scrollTo({top:0,behavior:"instant"});
    case "sim-prev": return to(c.i-1); case "sim-next": return c.i<refs(c).length-1?to(c.i+1):submit();
    case "sim-flag": c.f=c.f.includes(c.i)?c.f.filter(x=>x!==c.i):[...c.f,c.i]; store(); return keep();
    case "sim-furi": S.set.furi=!S.set.furi; save(); return keep(); case "sim-tr": S.set.tr=!S.set.tr; save(); return keep();
    case "sim-again": lim=Math.round(res.lim/60); return begin(res.p);
  }
});
function keep(){ const y=scrollY; view==="run"?draw():drawRes(); scrollTo({top:y,behavior:"instant"}); }
document.addEventListener("keydown",e=>{ if(view!=="run"||e.ctrlKey||e.metaKey||e.altKey||document.querySelector(".sim-dlg")) return;
  if(e.key==="ArrowRight") to(D.cur.i+1); else if(e.key==="ArrowLeft") to(D.cur.i-1); else if(/^[1-4]$/.test(e.key)){ const b=box().querySelector(`[data-pick="${e.key-1}"]`); if(b) b.click(); } });
document.addEventListener("visibilitychange",()=>{ if(view!=="run") return; if(document.visibilityState==="visible") start(); else { tick(); stop(); store(); } });
addEventListener("pagehide",()=>{ if(view==="run"){ stop(); store(); } });
function route(){ const [t,p]=location.hash.slice(1).split("/"); if(t!=="sim"){ if(view!=="home"){ if(view==="run") store(); home(); } if(t&&document.getElementById(t)) go(t); return; }
  if(!document.getElementById("sim").classList.contains("on")){ const h=location.hash; go("sim"); history.replaceState(null,"",h); }
  if(p==="run"&&D.cur) return run(); const h=p&&D.hist.find(x=>x.t===+p); if(h) return result(h); if(view==="run") store(); if(p) setHash("sim"); home(); }
addEventListener("popstate",()=>{ document.querySelectorAll(".sim-dlg").forEach(x=>x.querySelector('[data-v=""]').click()); route(); });
document.querySelector('nav button[data-tab="sim"]').addEventListener("click",()=>home());
/* waktu ujian ikut tercatat sebagai waktu belajar "soal" */
const prev=window.STUDY_STATE; window.STUDY_STATE=()=>view==="run"?"s":prev?prev():null;
/* hasil dari perangkat lain (ui/sync.js) */
window.TG2SIM={reload(){ const n=load(); D.hist=n.hist; if(view!=="run") D.cur=n.cur; if(view==="home") home(); }, get state(){ return {view,D}; }};
home(); if(h0.startsWith("sim")){ history.replaceState(null,"","#"+h0); route(); } // h0: alamat awal, dibaca tg2.html sebelum go()
})();
