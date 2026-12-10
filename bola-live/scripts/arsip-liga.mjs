// V68 (uji, 10 Des 2026): apakah "liga rumah" berbobot waktu memperbaiki Model BL untuk tim promosi/degradasi?
// Model BL dilatih ulang tiap pekan dari laga sebelumnya (rollingBacktest) dua kali: cara lama (homeHL 0) dan cara baru (homeHL = H hari).
// Dinilai dengan log loss berpasangan pada laga yang sama. Lolos bila perbaikan > 2 x galat baku pada laga tim yang pindah liga,
// dan keseluruhan tidak memburuk. Hanya laporan; tidak mengubah situs.
import {readFileSync,writeFileSync,appendFileSync} from "node:fs";
import {rollingBacktest,DEF} from "./model.mjs";
import {toMs} from "./arsip-uji.mjs";

const DAY=864e5,ll=(p,o)=>-Math.log(Math.max(p[o]/100,1e-6));

// laga "pindah liga": salah satu tim memainkan laga liga lain (selain piala/Eropa yang tidak ada di arsip) dalam 400 hari sebelumnya
export function movers(ms){const S=ms.slice().sort((a,b)=>a.t-b.t),last=new Map(),flag=new Map();
  for(const m of S){let f=false;for(const id of [m.h,m.a]){const L=last.get(id)||[];if(L.some(x=>x.l!==m.l&&m.t-x.t<=400*DAY))f=true;L.push({l:m.l,t:m.t});last.set(id,L.filter(x=>m.t-x.t<=400*DAY))}flag.set(m.id,f)}
  return flag}

export function paired(A,B,keep){const Bm=new Map(B.map(r=>[r.id,r])),D=[];
  for(const a of A){if(keep&&!keep(a))continue;const b=Bm.get(a.id);if(!b)continue;D.push(ll(a.p,a.o)-ll(b.p,b.o))}
  const n=D.length;if(n<2)return{n,gain:0,se:0};const mu=D.reduce((s,x)=>s+x,0)/n,se=Math.sqrt(D.reduce((s,x)=>s+(x-mu)**2,0)/(n-1)/n);
  return{n,gain:+(mu*1000).toFixed(3),se:+(se*1000).toFixed(3)}}

export function compare(ms,{from,to,hs=[30,60,90]}){const base=rollingBacktest(ms,from,to,{...DEF,hl:120},7),mv=movers(ms);
  const res=hs.map(h=>{const alt=rollingBacktest(ms,from,to,{...DEF,hl:120,homeHL:h},7);
    const all=paired(base,alt),mov=paired(base,alt,r=>mv.get(r.id));
    return{homeHL:h,all,mov,ok:mov.n>=200&&mov.gain>2*mov.se&&all.gain>-all.se}});
  return{n:base.length,nMov:base.filter(r=>mv.get(r.id)).length,res}}

export function report(C){const L=[`Model BL walk-forward: ${C.n} laga, ${C.nMov} melibatkan tim yang pindah liga (promosi/degradasi) dalam 400 hari`,
  "perbaikan log loss (x0,001, positif = cara baru lebih baik) ± galat baku",""];
  for(const r of C.res)L.push(`${r.ok?"LOLOS":"tidak lolos"} · liga rumah berbobot waktu ${r.homeHL} hari · tim pindah liga: ${r.mov.gain} ±${r.mov.se} (n ${r.mov.n}) · semua laga: ${r.all.gain} ±${r.all.se}`);
  return L.join("\n")}

async function main(){const A0=JSON.parse(readFileSync((process.env.ARSIP_DIR||"arsip").replace(/\/*$/,"/")+"arsip.json","utf8"));
  const from=Date.parse(process.env.ARSIP_TEST_FROM||"2023-08-01"),to=Date.now(),t0=Date.now();
  const C=compare(toMs(A0.rows),{from,to});const txt=report(C);console.log(txt);console.log(`(${Math.round((Date.now()-t0)/1000)} dtk)`);
  if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,"```\n"+txt+"\n```\n");
  if(process.env.ARSIP_OUT)writeFileSync(process.env.ARSIP_OUT,JSON.stringify({updated:new Date().toISOString(),...C}))}
if(import.meta.url===`file://${process.argv[1]}`)await main();
