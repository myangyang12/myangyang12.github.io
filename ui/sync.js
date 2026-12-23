/* Penggabungan progres antar-perangkat (GitHub Gist), dipakai bersama oleh N1, N3, dan TG2.
   - SRS: kartu dengan review terakhir paling baru menang.
   - Tanda hafal, jawaban kuis Kelas, jawaban paket & riwayat simulasi TG2: digabung 3 arah memakai salinan terakhir yang tersinkron
     (localStorage "sync_base_v1"), jadi menghapus tanda / mengulang paket ikut tersinkron, bukan muncul lagi.
   - Hitungan (aktivitas, jumlah salah): selisih sejak sinkron terakhir yang dijumlahkan.
   Di N1 proses sinkron dijalankan index.html; di N3/TG2 dijalankan bagian bawah file ini (atribut data-page). */
(function(){
"use strict";
const BASE="sync_base_v1", GFILE="dojo-progress.json";
const SRS_KEYS=["srs_n1_v1","srs_n3_v1","kelas_srs_v1","n3k_srs_v1"];
const EXTRA={ n3k_known_v1:"map", n3_stats_v1:"stats", n3_bunpo_v1:"ok", n3_kanji_v1:"ok", tg2_ans_v1:"map2", kelas_quiz_v1:"map2", tg2_sim_v1:"hist" };
const rd=k=>{ try{ const o=JSON.parse(localStorage.getItem(k)); return o&&typeof o==="object"?o:null; }catch(e){ return null; } };
const wr=(k,v)=>{ try{ localStorage.setItem(k,JSON.stringify(v)); return true; }catch(e){ return false; } };
const canon=o=>JSON.stringify(o,(k,v)=>v&&typeof v==="object"&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(x=>[x,v[x]])):v);
const same=(a,b)=>canon(a??null)===canon(b??null);
const keys=(...os)=>[...new Set(os.flatMap(o=>Object.keys(o||{})))];

function srsMerge(k,a,b){
  if(!a) return b||null; if(!b) return a;
  if(/^srs_/.test(k)){ // Review SRS: kartu dengan review terakhir paling baru menang; riwayat digabung
    const o=Object.assign({},b,a), cards=Object.assign({},b.cards||{});
    for(const [id,c] of Object.entries(a.cards||{})){ const r=cards[id]; if(!r||(c.last_review||0)>=(r.last_review||0)) cards[id]=c; }
    const seen=new Set(), log=[]; for(const e of [...(b.log||[]),...(a.log||[])]){ const key=e[0]+"|"+e[1]; if(!seen.has(key)){ seen.add(key); log.push(e); } }
    log.sort((x,y)=>x[0]-y[0]); const fail=Object.assign({},b.fail||{}); for(const [w,n] of Object.entries(a.fail||{})) fail[w]=Math.max(n,fail[w]||0);
    return Object.assign(o,{cards,log:log.slice(-12000),fail,notes:Object.assign({},b.notes||{},a.notes||{}),susp:Object.assign({},b.susp||{},a.susp||{})}); }
  const out=Object.assign({},b); for(const [id,c] of Object.entries(a)){ const r=out[id]; if(!r||(c.last||0)>=(r.last||0)) out[id]=c; } return out; // kuis SRS lama
}

/* l = di perangkat ini, r = di Gist, b = salinan sinkron terakhir (undefined = belum pernah) */
const eq=(a,b)=>a===b||(!!a&&!!b&&typeof a==="object"&&same(a,b));
const pick=(l,r,b)=> eq(l,r)?l : b===undefined?(l===undefined?r:l) : eq(l,b)?r : l;
function mMap(l,r,b){ const o={}; for(const k of keys(l,r)){ const v=pick(l?.[k],r?.[k],b?b[k]:undefined); if(v!==undefined) o[k]=v; } return o; }
function mMap2(l,r,b){ const o={}; for(const k of keys(l,r)){ const v=mMap(l?.[k],r?.[k],b?.[k]); if(Object.keys(v).length) o[k]=v; } return o; }
function mCount(l,r,b){ const o={}; for(const k of keys(l,r)){ const x=+l?.[k]||0, y=+r?.[k]||0; const v=b?Math.max(0,y+x-(+b[k]||0)):Math.max(x,y); if(v) o[k]=v; } return o; }
function mList(l,r,b,max){ l=l||[]; r=r||[]; if(same(l,r)) return l; if(b){ if(same(l,b)) return r; if(same(r,b)) return l;
    if(same(l.slice(0,b.length),b)) return r.concat(l.slice(b.length)).slice(-max); }
  return l.length>=r.length?l:r; }
function mStats(l,r,b){ const mx=(x,y)=>x==null?(y??null):y==null?x:Math.max(x,y), time={}; for(const k of keys(l.time,r.time)) time[k]=Math.max(+l.time?.[k]||0,+r.time?.[k]||0);
  const o={days:mCount(l.days,r.days,b?.days||(b?{}:null)),time,quiz:mList(l.quiz,r.quiz,b?.quiz,50),best:mx(l.best,r.best),miss:mCount(l.miss,r.miss,b?.miss||(b?{}:null))};
  for(const k of ["goal","tgoal"]){ const v=pick(l[k],r[k],b?.[k]); if(v!==undefined) o[k]=v; } return o; }
const SKEYS=["days","time","quiz","best","miss","goal","tgoal"];
const view=(kind,o)=>!o?null : kind==="ok"?(o.ok||{}) : kind==="hist"?Object.fromEntries((o.hist||[]).map(h=>[h.t,h])) : kind==="stats"?Object.fromEntries(SKEYS.filter(k=>o[k]!==undefined).map(k=>[k,o[k]])) : kind==="map2"?Object.fromEntries(Object.entries(o).filter(([k,v])=>v&&Object.keys(v).length)) : o;
function merge(kind,l,r,b){ if(!l) return r; if(!r) return l; if(same(l,r)) return l;
  if(kind==="hist"){ const m=mMap(l,r,b); return Object.fromEntries(Object.keys(m).sort((x,y)=>x-y).slice(-30).map(k=>[k,m[k]])); } // riwayat simulasi: 30 terakhir
  return kind==="map2"?mMap2(l,r,b) : kind==="stats"?mStats(l,r,b) : mMap(l,r,b); }

/* Gabungkan data lokal dengan R (isi Gist). Mengubah R di tempat.
   changed = kunci lokal yang berubah; commit() dipanggil hanya setelah Gist berhasil disimpan. */
function apply(R,gistId){
  const changed=[], done={}; let B=rd(BASE); if(!B||B.g!==gistId||!B.k) B={g:gistId,k:{}};
  R.srs=R.srs||{}; R.extra=R.extra||{};
  for(const k of SRS_KEYS){ const l=rd(k), m=srsMerge(k,l,R.srs[k]); if(!m) continue;
    if(!same(l,m)){ if(!wr(k,m)) continue; changed.push(k); } R.srs[k]=m; }
  for(const [k,kind] of Object.entries(EXTRA)){ const raw=rd(k), l=view(kind,raw), r=R.extra[k]||null; if(!l&&!r) continue;
    const m=merge(kind,l,r,B.k[k]);
    if(!same(l,m)){ if(!wr(k,kind==="ok"?Object.assign({},raw,{ok:m}):kind==="hist"?Object.assign({},raw,{hist:Object.values(m).sort((x,y)=>x.t-y.t)}):kind==="stats"?Object.assign({},raw,m):m)) continue; changed.push(k); }
    if(r) B.k[k]=r; else delete B.k[k]; // sampai Gist tersimpan, acuannya tetap isi Gist yang tadi dibaca
    R.extra[k]=m; done[k]=m; }
  wr(BASE,B);
  return {changed,commit(){ Object.assign(B.k,JSON.parse(JSON.stringify(done))); wr(BASE,B); }};
}
const lock=fn=>navigator.locks?navigator.locks.request("dojo_sync",fn):fn();
window.SyncData={srsMerge,apply,lock,merge,EXTRA,SRS_KEYS,same};

/* ---------- beberapa tab: data yang diubah tab lain dimuat ulang supaya tidak tertimpa data lama di tab ini ---------- */
const WATCH=["n1dojo_v2",...SRS_KEYS,...Object.keys(EXTRA)], raw=k=>{ try{ return localStorage.getItem(k); }catch(e){ return null; } };
const push=ks=>{ if(ks.length&&window.SYNC_APPLY) try{ window.SYNC_APPLY(ks); }catch(e){ console.error(e); } };
let snap=null;
addEventListener("storage",e=>{ if(WATCH.includes(e.key)&&e.newValue!==null) push([e.key]); });
document.addEventListener("visibilitychange",()=>{ // HP bisa membekukan tab di latar belakang: bandingkan lagi saat kembali
  if(document.visibilityState==="hidden") snap=Object.fromEntries(WATCH.map(k=>[k,raw(k)]));
  else if(snap){ const s=snap; snap=null; push(WATCH.filter(k=>raw(k)!==null&&raw(k)!==s[k])); } });

/* ---------- sinkron otomatis di halaman N3 & TG2 (token dihubungkan di Pengaturan N1) ---------- */
if(!document.currentScript||!document.currentScript.dataset.page) return;
let busy=false, again=false, timer=0;
const cfg=()=>{ const c=rd("dojo_sync_v1"); return c&&c.token&&c.gistId?c:null; };
async function gh(c,opt){ const r=await fetch("https://api.github.com/gists/"+c.gistId,Object.assign({cache:"no-store",headers:{Authorization:"Bearer "+c.token,Accept:"application/vnd.github+json","Content-Type":"application/json"}},opt)); if(!r.ok) throw new Error("HTTP "+r.status); return r.json(); }
async function run(){
  const c=cfg(); if(!c) return false; if(busy){ again=true; return false; } busy=true;
  try{ return await lock(async()=>{
    const g=await gh(c), f=g.files&&g.files[GFILE]; if(!f) return false;
    const R=JSON.parse((f.truncated?await (await fetch(f.raw_url,{cache:"no-store"})).text():f.content)||"{}");
    const before=canon([R.srs||{},R.extra||{}]), res=apply(R,c.gistId);
    if(res.changed.length&&window.SYNC_APPLY){ try{ window.SYNC_APPLY(res.changed); }catch(e){ console.error(e); } }
    if(canon([R.srs,R.extra])!==before){ R.saved=Date.now(); await gh(c,{method:"PATCH",body:JSON.stringify({files:{[GFILE]:{content:JSON.stringify(R)}}})}); }
    res.commit(); return true; });
  }catch(e){ return false; }
  finally{ busy=false; if(again){ again=false; setTimeout(run,1500); } }
}
window.onDojoSave=()=>{ if(!cfg()) return; clearTimeout(timer); timer=setTimeout(run,8000); };
window.SyncData.run=run;
document.addEventListener("DOMContentLoaded",()=>setTimeout(run,300));
document.addEventListener("visibilitychange",run);
setInterval(()=>{ if(document.visibilityState==="visible") run(); },120000);
})();
