/* Pembiasan tepi kaca (lensa) untuk elemen melayang.
   Hanya di browser berbasis Chromium: Safari/Firefox belum mendukung backdrop-filter:url(),
   di sana tetap memakai blur + kilau tepi dari glass.css. */
(function(){
"use strict";
const ch=navigator.userAgentData&&navigator.userAgentData.brands&&navigator.userAgentData.brands.some(b=>/Chromium/.test(b.brand));
if(!ch||matchMedia("(prefers-reduced-transparency: reduce)").matches||matchMedia("(prefers-contrast: more)").matches) return;
const SEL="nav,.lang-tabs,.srs-bar,.pv-head,.sim-top,.n3-toggle,.st-pill,.ui-theme-pop,.ui-sheet .sh,.ux-modal .box";
const NS="http://www.w3.org/2000/svg", svg=document.createElementNS(NS,"svg");
svg.setAttribute("aria-hidden","true"); svg.style.cssText="position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
let n=0; const seen=new WeakMap(), cache=new Map();
/* peta geser: abu-abu = diam, makin ke tepi makin membelok ke dalam */
function map(w,h,r,d){ const s=Math.min(1,360/Math.max(w,h)), W=Math.max(2,Math.round(w*s)), H=Math.max(2,Math.round(h*s)), R=r*s, D=d*s;
  const c=document.createElement("canvas"); c.width=W; c.height=H; const x=c.getContext("2d"), im=x.createImageData(W,H), a=im.data;
  for(let j=0;j<H;j++) for(let i=0;i<W;i++){ const px=i+.5-W/2, py=j+.5-H/2, qx=Math.abs(px)-(W/2-R), qy=Math.abs(py)-(H/2-R);
    let nx=0,ny=0,sd; if(qx>0&&qy>0){ const l=Math.hypot(qx,qy)||1; sd=l-R; nx=qx/l; ny=qy/l; } else if(qx>qy){ sd=qx-R; nx=1; } else { sd=qy-R; ny=1; }
    const t=Math.max(0,Math.min(1,1+sd/D)), m=t*t*t, k=(j*W+i)*4;
    a[k]=128-127*nx*Math.sign(px)*m; a[k+1]=128-127*ny*Math.sign(py)*m; a[k+2]=128; a[k+3]=255; }
  x.putImageData(im,0,0); return c.toDataURL(); }
function lens(el){ const w=el.offsetWidth, h=el.offsetHeight; if(w<24||h<24) return;
  const r=Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius)||0,w/2,h/2), key=w+"x"+h+"r"+Math.round(r); const st=seen.get(el); if(st&&st.key===key) return;
  let id=cache.get(key);
  if(!id){ id="lg"+(++n); cache.set(key,id); const d=Math.min(26,h*.42,w*.42), f=document.createElementNS(NS,"filter");
    for(const [k,v] of Object.entries({id,x:0,y:0,width:w,height:h,filterUnits:"userSpaceOnUse",primitiveUnits:"userSpaceOnUse","color-interpolation-filters":"sRGB"})) f.setAttribute(k,v);
    f.innerHTML=`<feImage href="${map(w,h,r,d)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m"/><feDisplacementMap in="SourceGraphic" in2="m" scale="${Math.round(d*2.4)}" xChannelSelector="R" yChannelSelector="G"/>`;
    svg.appendChild(f); }
  const big=el.matches(".ui-theme-pop,.ui-sheet .sh,.ux-modal .box");
  el.style.setProperty("backdrop-filter",`var(--blur${big?"2":""}) url(#${id})`,"important"); seen.set(el,{key}); }
/* ukuran berubah terus saat jendela digeser: tunggu tenang dulu, lalu buang filter yang tidak dipakai lagi */
let pend=new Set(), pt=0;
const ro=new ResizeObserver(es=>{ es.forEach(e=>{ if(seen.has(e.target)) pend.add(e.target); else lens(e.target); }); if(pend.size){ clearTimeout(pt); pt=setTimeout(()=>{ pend.forEach(lens); pend.clear(); prune(); },140); } });
function prune(){ if(cache.size<14) return; const used=new Set([...document.querySelectorAll(SEL)].map(el=>(seen.get(el)||{}).key)); for(const [k,id] of cache) if(!used.has(k)){ const f=svg.querySelector("#"+id); if(f) f.remove(); cache.delete(k); } }
const watched=new WeakSet();
function scan(){ document.querySelectorAll(SEL).forEach(el=>{ if(!watched.has(el)){ watched.add(el); ro.observe(el); } }); }
function init(){ document.body.appendChild(svg); scan(); let q=0; new MutationObserver(()=>{ if(!q) q=requestAnimationFrame(()=>{ q=0; scan(); }); }).observe(document.body,{childList:true,subtree:true}); }
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",init); else init();
})();
