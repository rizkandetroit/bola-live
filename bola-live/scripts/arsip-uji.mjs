// V64: uji indikator dari arsip beberapa musim (walk-forward, tanpa bocor).
// 1) Model BL dilatih ulang tiap pekan hanya dari laga SEBELUM pekan itu, lalu memprediksi pekan itu (rollingBacktest).
// 2) Untuk tiap laga, indikator dihitung hanya dari laga sebelumnya. "Form tertimbang lawan" = poin didapat − poin harapan
//    (poin harapan = 3·P(menang)+P(seri) menurut Model BL SEBELUM laga itu, jadi sudah memperhitungkan kekuatan lawan & kandang).
// 3) Tiap indikator diberi satu bobot β (geser peluang menang kandang vs tamu), dipilih di data LATIH (musim lebih lama),
//    lalu dinilai di data UJI (musim terbaru) yang tidak dipakai memilih β. Lolos = log loss uji turun > 2 galat baku.
// Hanya menulis ringkasan ke log (dan ARSIP_OUT bila diisi). Tidak menyentuh data web.
import {readFileSync,writeFileSync,appendFileSync} from "node:fs";
import {rollingBacktest,DEF} from "./model.mjs";
const DAY=864e5;

export function toMs(rows){return rows.map(r=>({id:r[0],t:r[1]*1000,l:r[2],h:r[3],a:r[4],gh:r[5],ga:r[6],n:r[7]||0}))}
const pts=(gf,ga)=>gf>ga?3:gf===ga?1:0;

// riwayat per tim (urut waktu) dengan peluang BL pra-laga dari sudut pandang tim itu (bila ada)
export function histories(ms,P){const S=ms.slice().sort((a,b)=>a.t-b.t),H=new Map(),idx=new Map();
  for(const m of S){const p=P.get(m.id);for(const home of [1,0]){const id=home?m.h:m.a,L=H.get(id)||H.set(id,[]).get(id);
    const gf=home?m.gh:m.ga,ga=home?m.ga:m.gh,pw=p?(home?p[0]:p[2])/100:null,pd=p?p[1]/100:null;
    idx.set(m.id+":"+id,L.length);L.push({id:m.id,t:m.t,home,opp:home?m.a:m.h,pts:pts(gf,ga),xp:p?3*pw+pd:null})}}
  return{H,idx}}

// indikator untuk satu laga (hanya laga sebelumnya). Nilai positif = menguntungkan tuan rumah.
export function features(m,Hs){const {H,idx}=Hs,side=id=>{const L=H.get(id),i=idx.get(m.id+":"+id);return L&&i!=null?{L,prev:L.slice(0,i)}:null};
  const A=side(m.h),B=side(m.a);if(!A||!B)return null;
  const last=(X,k,f=()=>true)=>{const o=[];for(let j=X.prev.length-1;j>=0&&o.length<k;j--)if(f(X.prev[j]))o.push(X.prev[j]);return o.length===k?o:null};
  const adj=g=>g&&g.every(x=>x.xp!=null)?g.reduce((s,x)=>s+x.pts-x.xp,0):null,raw=g=>g?g.reduce((s,x)=>s+x.pts,0):null;
  const streak=X=>{let s=0;for(let j=X.prev.length-1;j>=0;j--){const p=X.prev[j].pts;if(p===3&&s>=0)s++;else if(p===0&&s<=0)s--;else break}return s};
  const d=(x,y)=>x==null||y==null?null:x-y;
  const fa=adj(last(A,5)),fb=adj(last(B,5));
  // kandang/tandang: form tertimbang lawan 5 laga kandang terakhir tuan rumah vs 5 laga tandang terakhir tamu
  const va=adj(last(A,5,x=>x.home===1)),vb=adj(last(B,5,x=>x.home===0));
  // H2H: rata-rata selisih poin tuan rumah di ≤5 pertemuan terakhir (≤4 tahun), minimal 2
  const meet=A.prev.filter(x=>x.opp===m.a&&m.t-x.t<4*365*DAY).slice(-5),h2h=meet.length>=2?meet.reduce((s,x)=>s+(x.pts-(x.pts===3?0:x.pts===0?3:1)),0)/meet.length/3:null;
  // istirahat (hari sejak laga sebelumnya di arsip; dibatasi 2..10)
  const rest=X=>{const p=X.prev[X.prev.length-1];return p?Math.max(2,Math.min(10,(m.t-p.t)/DAY)):null};
  return{formAdj:d(fa,fb),formRaw:d(raw(last(A,5)),raw(last(B,5))),beruntun:d(streak(A),streak(B)),kandangTandang:d(va,vb),h2h,istirahat:d(rest(A),rest(B))}}

const ll=(q,o)=>-Math.log(Math.max(q[o],1e-9));
export const shift=(p,b,x)=>{const e=Math.exp(b*x),h=p[0]*e,a=p[2]/e,s=h+p[1]+a;return[h/s,p[1]/s,a/s]};
// pilih β di latih, nilai di uji
export function testFeature(rows,key,cut){const R=rows.filter(r=>r.f[key]!=null);const tr=R.filter(r=>r.t<cut),te=R.filter(r=>r.t>=cut);
  if(tr.length<300||te.length<300)return{key,n:R.length,ntr:tr.length,nte:te.length,ok:false,why:"data kurang"};
  const sd=Math.sqrt(tr.reduce((s,r)=>s+r.f[key]**2,0)/tr.length)||1,z=r=>r.f[key]/sd;
  let best={b:0,v:Infinity};for(let b=-.3;b<=.3001;b+=.005){const v=tr.reduce((s,r)=>s+ll(shift(r.q,b,z(r)),r.o),0);if(v<best.v)best={b:+b.toFixed(3),v}}
  const D=te.map(r=>ll(r.q,r.o)-ll(shift(r.q,best.b,z(r)),r.o)),mu=D.reduce((a,b)=>a+b,0)/D.length,se=Math.sqrt(D.reduce((s,x)=>s+(x-mu)**2,0)/(D.length-1)/D.length);
  // tabel kelompok (kuintil, data uji): menang kandang nyata vs perkiraan BL
  const S=te.slice().sort((a,b)=>a.f[key]-b.f[key]),k=5,bins=[];for(let i=0;i<k;i++){const g=S.slice(Math.floor(i*S.length/k),Math.floor((i+1)*S.length/k));
    bins.push({lo:+g[0].f[key].toFixed(2),hi:+g[g.length-1].f[key].toFixed(2),n:g.length,win:+(100*g.filter(r=>r.o===0).length/g.length).toFixed(1),bl:+(100*g.reduce((s,r)=>s+r.q[0],0)/g.length).toFixed(1)})}
  return{key,n:R.length,ntr:tr.length,nte:te.length,beta:best.b,sd:+sd.toFixed(3),gain:+(mu*1000).toFixed(3),se:+(se*1000).toFixed(3),ok:mu>2*se&&best.b!==0,bins}}

export function analyse(rows,{from,to,cut,cfg={}}={}){const ms=toMs(rows);
  const bt=rollingBacktest(ms,from,to,{...DEF,hl:120,...cfg},7),P=new Map(bt.map(r=>[r.id,r.p])),Hs=histories(ms,P),byId=new Map(ms.map(m=>[m.id,m]));
  const R=bt.map(r=>({t:r.t,o:r.o,q:r.p.map(x=>x/100),f:features(byId.get(r.id),Hs)||{}}));
  const base={n:R.length,ll:+(R.reduce((s,r)=>s+ll(r.q,r.o),0)/R.length).toFixed(4),acc:+(100*R.filter(r=>r.q.indexOf(Math.max(...r.q))===r.o).length/R.length).toFixed(1)};
  const keys=["formAdj","formRaw","beruntun","kandangTandang","h2h","istirahat"];
  return{base,cut:new Date(cut).toISOString().slice(0,10),res:keys.map(k=>testFeature(R,k,cut))}}

const NM={formAdj:"1. Form 5 laga tertimbang lawan",formRaw:"1b. Form 5 laga mentah (poin)",beruntun:"1c. Menang/kalah beruntun",kandangTandang:"2. Form kandang (tuan rumah) vs tandang (tamu)",h2h:"6. Head-to-head ≤5 pertemuan",istirahat:"5. Selisih hari istirahat"};
export function report(A){const L=[`Model BL walk-forward: ${A.base.n} laga · log loss ${A.base.ll} · tebakan tepat ${A.base.acc}% · latih < ${A.cut} ≤ uji`,""];
  for(const r of A.res){if(r.why){L.push(`${NM[r.key]}: ${r.why} (latih ${r.ntr}, uji ${r.nte})`);continue}
    L.push(`${r.ok?"LOLOS":"tidak lolos"} · ${NM[r.key]} · n latih ${r.ntr} / uji ${r.nte} · β ${r.beta} per SD (SD ${r.sd}) · perbaikan log loss uji ${r.gain} ±${r.se} (×0,001)`);
    for(const b of r.bins)L.push(`    ${b.lo}..${b.hi}: n ${b.n} · menang kandang nyata ${b.win}% vs BL ${b.bl}%`)}
  return L.join("\n")}

async function main(){const A0=JSON.parse(readFileSync((process.env.ARSIP_DIR||"arsip").replace(/\/*$/,"/")+"arsip.json","utf8"));
  const from=Date.parse(process.env.ARSIP_TEST_FROM||"2023-08-01"),cut=Date.parse(process.env.ARSIP_CUT||"2025-07-01"),to=Date.now();
  const t0=Date.now(),A=analyse(A0.rows,{from,to,cut});const txt=report(A);console.log(txt);console.log(`\n(liga: ${A0.leagues.map(l=>l[1]).join(", ")} · ${Math.round((Date.now()-t0)/1000)} dtk)`);
  if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,"```\n"+txt+"\n```\n");
  if(process.env.ARSIP_OUT)writeFileSync(process.env.ARSIP_OUT,JSON.stringify({updated:new Date().toISOString(),leagues:A0.leagues,...A}))}
if(import.meta.url===`file://${process.argv[1]}`)await main();
