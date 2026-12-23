/* Tema "Calm": pilihan tema, sidebar/menu bawah, menu "Lainnya" */
(function(){
"use strict";
const KEY="ui_theme_v1", root=document.documentElement, mq=matchMedia("(prefers-color-scheme: dark)");
const getPref=()=>{ try{ return localStorage.getItem(KEY)||"system"; }catch(e){ return "system"; } };
const BGK="ui_bg_v1", BGS=[["gunung","Gunung","#A9C6BA"],["laut","Laut","#A9CAD1"],["senja","Senja","#E6C9BC"],["langit","Langit","#C2D8E6"],["polos","Polos","#DDE5DF"]];
const getBg=()=>{ let v; try{ v=localStorage.getItem(BGK); }catch(e){} return BGS.some(b=>b[0]===v)?v:"gunung"; };
const bgBtns=()=>{ const m=root.dataset.ctheme==="dark"?"d":"l"; return BGS.map(b=>`<button type="button" role="radio" data-uibg="${b[0]}" aria-checked="${b[0]===getBg()}" aria-label="Latar ${b[1]}"><i style="background-image:${b[0]==="polos"?`linear-gradient(135deg,${m==="d"?"#1B2721,#1D211D":"#D6E3DA,#E4E3D8"})`:`url(ui/bg/${b[0]}-${m}.webp)`}"></i>${b[1]}</button>`).join(""); };
const drawBgs=()=>document.querySelectorAll(".ui-bgs").forEach(x=>{ x.innerHTML=bgBtns(); });
function setBg(v){ try{ localStorage.setItem(BGK,v); }catch(e){} root.dataset.bg=v; document.querySelectorAll("[data-uibg]").forEach(b=>b.setAttribute("aria-checked",String(b.dataset.uibg===v))); }
document.addEventListener("click",e=>{ const b=e.target.closest&&e.target.closest("[data-uibg]"); if(b) setBg(b.dataset.uibg); });
let bgTheme="";
function apply(){ const p=getPref(), t=p==="system"?(mq.matches?"dark":"light"):p; root.dataset.ui="calm"; root.dataset.ctheme=t; root.dataset.bg=getBg(); root.style.colorScheme=t; if(bgTheme&&bgTheme!==t) drawBgs(); bgTheme=t;
  const m=document.querySelector('meta[name="theme-color"]'); if(m) m.content=t==="dark"?"#18231E":"#D9E5DC";
  document.querySelectorAll("[data-uitheme]").forEach(b=>{ b.setAttribute("aria-checked",String(b.dataset.uitheme===p)); if(b.classList.contains("chip")) b.classList.toggle("on",b.dataset.uitheme===p); }); }
function setPref(p){ try{ localStorage.setItem(KEY,p); }catch(e){} apply(); if(window.UX) UX.toast("Tema: "+({light:"Terang",dark:"Gelap",system:"Ikuti sistem"})[p]); }
mq.addEventListener?mq.addEventListener("change",apply):mq.addListener(apply);
addEventListener("storage",e=>{ if(e.key===KEY||e.key===BGK){ apply(); drawBgs(); } });
apply();
const OPTS=[["light","☀️","Terang"],["dark","🌙","Gelap"],["system","🖥️","Ikuti sistem"]];

function init(){
  /* --- tombol tema di header --- */
  const host=document.querySelector(".top-r")||document.querySelector(".hero .top>div:last-child");
  if(host&&!document.getElementById("ui-theme-btn")){
    const w=document.createElement("div"); w.className="ui-theme";
    w.innerHTML='<button class="icon-btn" id="ui-theme-btn" aria-haspopup="true" aria-expanded="false" aria-label="Pilih tema dan latar" title="Tema & latar">🌓</button><div class="ui-theme-pop" role="menu" hidden>'+OPTS.map(o=>`<button role="menuitemradio" data-uitheme="${o[0]}">${o[1]} ${o[2]}</button>`).join("")+'<h5>Latar</h5><div class="ui-bgs" role="radiogroup" aria-label="Latar"></div></div>';
    host.insertBefore(w,host.firstChild);
    const b=w.querySelector("#ui-theme-btn"), pop=w.querySelector(".ui-theme-pop");
    const close=()=>{ pop.hidden=true; b.setAttribute("aria-expanded","false"); };
    b.onclick=e=>{ e.stopPropagation(); pop.hidden=!pop.hidden; if(!pop.hidden) drawBgs(); b.setAttribute("aria-expanded",String(!pop.hidden)); };
    pop.addEventListener("click",e=>{ const x=e.target.closest("[data-uitheme]"); if(x){ setPref(x.dataset.uitheme); close(); } });
    document.addEventListener("click",e=>{ if(!w.contains(e.target)) close(); });
    document.addEventListener("keydown",e=>{ if(e.key==="Escape") close(); });
  }
  apply();

  /* --- Pengaturan N1: pilihan tema lama dipakai untuk tema baru --- */
  const st=document.getElementById("set-theme");
  if(st){ const lb=st.previousElementSibling; if(lb&&lb.tagName==="LABEL"){ lb.style.display=""; lb.textContent="Tema tampilan"; }
    const map={auto:"system",light:"light",dark:"dark"}, names={auto:"🖥️ Ikuti sistem",light:"☀️ Terang",dark:"🌙 Gelap"};
    st.querySelectorAll(".chip").forEach(c=>{ const v=map[c.dataset.v]; c.textContent=names[c.dataset.v]||c.textContent; c.setAttribute("data-uitheme",v); c.onclick=e=>{ e.stopImmediatePropagation(); setPref(v); }; });
    const bl=document.createElement("label"); bl.textContent="Latar"; const bd=document.createElement("div"); bd.id="set-bg"; bd.className="ui-bgs"; bd.setAttribute("role","radiogroup"); bd.setAttribute("aria-label","Latar"); st.after(bl,bd); drawBgs();
    const sec=st.closest("section"); if(sec) sec.addEventListener("click",()=>setTimeout(apply,0)); const sb=document.getElementById("settings-btn"); if(sb) sb.addEventListener("click",()=>setTimeout(apply,0));
    new MutationObserver(()=>{ const p=getPref(); st.querySelectorAll(".chip").forEach(c=>{ const want=c.dataset.uitheme===p; if(c.classList.contains("on")!==want) c.classList.toggle("on",want); }); }).observe(st,{subtree:true,attributes:true,attributeFilter:["class"]}); }
  apply();
  /* --- beranda: "Review SRS hari ini" jadi hal pertama yang terlihat --- */
  const mini=document.querySelector(".srs-mini"), top=document.querySelector(".hero .top");
  if(mini&&top){ top.insertAdjacentElement("afterend",mini); mini.classList.add("in-hero"); }
  /* --- navigasi: grup (desktop) & menu bawah (HP) --- */
  const nav=document.querySelector("nav .in"); if(!nav) return;
  const page=/n3\.html/.test(location.pathname)?"n3":/tg2\.html/.test(location.pathname)?"tg2":"n1";
  const CFG={
    n1:{brand:["一","Belajar bareng YangYang","JLPT N1"],groups:{kelas:"Belajar",srs:"Latihan"},primary:["home","kelas","srs","quiz"]},
    n3:{brand:["三","Belajar bareng YangYang","JLPT N3"],groups:{n3:"Materi",srs:"Latihan"},primary:["home","n3","bunpo","kanji","srs"]},
    tg2:{brand:["TG2","Belajar bareng YangYang","Tokutei Ginou 2"],groups:{bc:"Latihan soal"},primary:null}
  }[page];
  const btns=[...nav.querySelectorAll("button[data-tab]")];
  if(page==="n1"){ const order=["home","kelas","grammar","vocab","kanji","exam","srs","flash","quiz"]; // SRS dikelompokkan dengan latihan
    order.forEach(t=>{ const b=btns.find(x=>x.dataset.tab===t); if(b) nav.appendChild(b); }); const ex=nav.querySelector(".nav-exit"); if(ex) nav.appendChild(ex); }
  const brand=document.createElement("div"); brand.className="side-brand"; brand.innerHTML=`<i>${CFG.brand[0]}</i><span>${CFG.brand[2]}<small>${CFG.brand[1]}</small></span>`; nav.insertBefore(brand,nav.firstChild);
  Object.entries(CFG.groups).forEach(([t,label])=>{ const b=nav.querySelector(`button[data-tab="${t}"]`); if(b){ const g=document.createElement("span"); g.className="nav-group"; g.textContent=label; nav.insertBefore(g,b); } });
  if(CFG.primary){
    const more=[...nav.querySelectorAll("button[data-tab]")].filter(b=>!CFG.primary.includes(b.dataset.tab));
    more.forEach(b=>b.classList.add("more-item"));
    const settings=document.getElementById("settings-btn");
    if(more.length||settings){
      const mb=document.createElement("button"); mb.className="ui-more-btn"; mb.type="button"; mb.setAttribute("aria-haspopup","dialog");
      mb.innerHTML='<span class="ic">☰</span><span>Lainnya</span>'; nav.appendChild(mb);
      const sync=()=>mb.classList.toggle("on",more.some(b=>b.classList.contains("on"))||document.getElementById("settings")?.classList.contains("on"));
      new MutationObserver(sync).observe(nav,{subtree:true,attributes:true,attributeFilter:["class"]}); sync();
      mb.onclick=()=>openSheet(more,settings);
    }
  }
  /* --- keyboard HP terbuka: sembunyikan menu bawah agar tidak menutupi isian --- */
  const vv=window.visualViewport; if(vv){ const f=()=>document.body.classList.toggle("kb-open",innerHeight-vv.height>150); vv.addEventListener("resize",f); }
}
function openSheet(items,settings){
  const s=document.createElement("div"); s.className="ui-sheet"; s.setAttribute("role","dialog"); s.setAttribute("aria-modal","true"); s.setAttribute("aria-label","Menu lainnya");
  const pref=getPref();
  s.innerHTML=`<div class="sh"><div class="grab"></div><h4>Menu lainnya</h4><div class="row2">${items.map((b,i)=>`<button data-i="${i}" class="${b.classList.contains("on")?"on":""}">${b.innerHTML}</button>`).join("")}${settings?`<button data-set="1"><span class="ic">⚙️</span><span>Pengaturan</span></button>`:""}</div>
    <h4>Tema</h4><div class="row3">${OPTS.map(o=>`<button data-uitheme="${o[0]}" aria-checked="${o[0]===pref}">${o[1]} ${o[2]}</button>`).join("")}</div>
    <h4>Latar</h4><div class="ui-bgs" role="radiogroup" aria-label="Latar">${bgBtns()}</div></div>`;
  const close=()=>{ document.removeEventListener("keydown",key); s.classList.add("out"); setTimeout(()=>s.remove(),matchMedia("(prefers-reduced-motion: reduce)").matches?0:160); };
  const key=e=>{ if(e.key==="Escape") close(); };
  s.addEventListener("click",e=>{ if(e.target===s) return close(); const b=e.target.closest("button"); if(!b) return;
    if(b.dataset.i!==undefined){ close(); items[+b.dataset.i].click(); }
    else if(b.dataset.set){ close(); settings.click(); }
    else if(b.dataset.uitheme){ setPref(b.dataset.uitheme); s.querySelectorAll("[data-uitheme]").forEach(x=>x.setAttribute("aria-checked",String(x===b))); } });
  document.addEventListener("keydown",key); document.body.appendChild(s); const f=s.querySelector("button"); if(f) f.focus();
}
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",init); else init();
window.UITheme={apply,setPref,getPref};
})();
