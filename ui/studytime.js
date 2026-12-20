/* Waktu belajar bersama untuk N1, N3, TG2 & Review SRS.
   Dua jenis: "v" = kuis kosakata, "s" = kuis soal / latihan soal.
   Data: localStorage "study_time_v1" = {v:1, days:{"YYYY-MM-DD":{v:detik, s:detik}}}
   - Hanya dihitung saat halaman memberi tahu ada soal yang siap dikerjakan (window.STUDY_STATE()).
   - Dijeda saat tab tersembunyi; tidak ada syarat klik.
   - Dihitung dari selisih jam sebenarnya, dipotong di tengah malam (tanggal lokal = tanggal kalender).
   - Satu tab saja yang mencatat pada satu waktu (sewa/lease di localStorage). */
(function(){
  if(window.StudyTime) return;
  const KEY="study_time_v1", LEASE="study_time_lease", SKEY="study_sess_v1";
  const ME=Math.random().toString(36).slice(2,10);
  const dkey=t=>new Date(t).toLocaleDateString("sv");
  const r3=x=>Math.round(x*1000)/1000;
  const rd=k=>{ try{ return JSON.parse(localStorage.getItem(k)); }catch(e){ return null; } };
  function load(){ const o=rd(KEY); return (o&&o.days)?o:{v:1,days:{}}; }
  function add(t0,t1,kind){ // catat [t0,t1) ms, dipotong per tanggal lokal
    if(!(t1>t0)) return; const D=load();
    while(t0<t1){ const d=new Date(t0); const mid=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1).getTime(); const e=Math.min(t1,mid);
      const k=dkey(t0), o=D.days[k]||(D.days[k]={v:0,s:0}); o[kind]=r3((o[kind]||0)+(e-t0)/1000); t0=e; }
    try{ localStorage.setItem(KEY,JSON.stringify(D)); }catch(e){}
  }
  /* --- sesi --- */
  let sess=null;            // {kind, sec, id}
  let mark=0;               // waktu terakhir yang sudah dicatat (ms), 0 = sedang jeda
  const MAXSTEP=3000;       // lebih dari ini antar-detak = perangkat tidur/beku → tidak dihitung
  function sessId(kind){ return location.pathname+location.search+location.hash+"|"+kind; }
  function saveSess(){ try{ if(sess) sessionStorage.setItem(SKEY,JSON.stringify(sess)); else sessionStorage.removeItem(SKEY); }catch(e){} }
  function haveLease(now){ const l=rd(LEASE);
    if(!l||l.id===ME||now-l.t>2500||document.hasFocus()){ try{ localStorage.setItem(LEASE,JSON.stringify({id:ME,t:now})); }catch(e){} return true; }
    return false; }
  function dropLease(){ const l=rd(LEASE); if(l&&l.id===ME){ try{ localStorage.removeItem(LEASE); }catch(e){} } }
  function flush(force){ // catat waktu sampai sekarang (tulis paling sering 1×/detik, kecuali saat jeda/selesai)
    if(!sess||!mark) return; const now=Date.now(); if(!force&&now-mark<1000) return;
    if(!haveLease(now)){ mark=now; return; }
    const step=Math.min(now-mark,MAXSTEP); if(step>0){ add(now-step,now,sess.kind); sess.sec=r3(sess.sec+step/1000); saveSess(); }
    mark=now;
  }
  const visible=()=>document.visibilityState==="visible";
  function want(){ let k=null; try{ k=typeof window.STUDY_STATE==="function"?window.STUDY_STATE():null; }catch(e){} return k==="v"||k==="s"?k:null; }
  function check(){
    const k=want();
    if(sess&&(sess.kind!==k||sess.id!==sessId(k))){ flush(true); sess=null; mark=0; saveSess(); dropLease(); }      // selesai / keluar / ganti jenis
    if(k&&!sess){ const old=(()=>{ try{ return JSON.parse(sessionStorage.getItem(SKEY)); }catch(e){ return null; } })();
      sess=window.STUDY_RESUME&&old&&old.id===sessId(k)?{kind:k,sec:+old.sec||0,id:old.id}:{kind:k,sec:0,id:sessId(k)}; mark=0; saveSess(); }
    if(sess){ if(visible()){ if(!mark) mark=Date.now(); else flush(); } else { flush(true); mark=0; } }
    pill(); emit();
  }
  /* --- tampilan --- */
  const mmss=s=>{ s=Math.floor(s); const m=Math.floor(s/60); return (m<10?"0":"")+m+":"+String(s%60).padStart(2,"0"); };
  let el=null;
  function pill(){
    if(!document.body) return;
    if(!sess){ if(el) el.hidden=true; return; }
    if(!el){ el=document.createElement("div"); el.className="st-pill"; el.setAttribute("role","timer"); el.setAttribute("aria-label","Waktu sesi"); document.body.appendChild(el); }
    el.hidden=false; el.classList.toggle("paused",!mark);
    el.innerHTML=`<span aria-hidden="true">⏱</span> <b>${mmss(sess.sec)}</b><small>${sess.kind==="v"?"Kosakata":"Soal"}${mark?"":" · jeda"}</small>`;
  }
  let lastEmit="";
  function emit(){ const t=day(dkey(Date.now())); const sig=dkey(Date.now())+"|"+Math.floor(t.total);
    if(sig===lastEmit) return; lastEmit=sig; try{ window.dispatchEvent(new CustomEvent("studytime",{detail:t})); }catch(e){} }
  /* --- baca (sumber tunggal untuk beranda, kalender, statistik) --- */
  function legacy(d){ // data lama tanpa rincian jenis: dibaca apa adanya, tidak diubah
    let x=0; const a=rd("dojo_time_v1"); if(a&&a.days&&a.days[d]) x+=+a.days[d].jp||0;
    const b=rd("n3_stats_v1"); if(b&&b.time&&b.time[d]) x+=+b.time[d]||0;
    const y=rd("dojo_sync_v1"); const ot=y&&y.others&&y.others.time&&y.others.time[d]; if(ot) x+=+ot.jp||0;
    return x; }
  function others(d){ const y=rd("dojo_sync_v1"); const o=y&&y.others&&y.others.st&&y.others.st[d]; return o?{v:+o.v||0,s:+o.s||0}:{v:0,s:0}; }
  function day(d){ const D=load(), a=D.days[d]||{}, o=others(d), old=legacy(d);
    const v=(+a.v||0)+o.v, s=(+a.s||0)+o.s; return {date:d,v,s,old,total:v+s+old}; }
  /* --- detak 1 detik --- */
  setInterval(check,250);
  document.addEventListener("visibilitychange",check);
  addEventListener("pagehide",()=>{ flush(true); mark=0; dropLease(); });
  addEventListener("focus",check);
  addEventListener("storage",e=>{ if(e.key===KEY||e.key==="dojo_time_v1"||e.key==="n3_stats_v1"||e.key==="dojo_sync_v1"){ lastEmit=""; emit(); } });
  document.addEventListener("DOMContentLoaded",check);
  window.StudyTime={ day, check, mmss, today:()=>day(dkey(Date.now())), get session(){ return sess?{kind:sess.kind,sec:sess.sec,paused:!mark}:null; }, KEY };
})();
