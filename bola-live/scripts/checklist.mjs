// V65: data "Daftar periksa 7 indikator" untuk Match Center (hanya TAMPILAN, tidak mengubah peluang).
// Form tertimbang lawan: 5 laga terakhir tim (semua kompetisi) dengan poin harapan tiap laga = 3·P(menang)+P(seri)
// menurut kekuatan Model BL SAAT INI (kekuatan lawan + kandang/tandang). Selisih poin nyata − harapan = tampil di atas/di bawah perkiraan.
import {predictModel,strengthRanks} from "./model.mjs";
const r2=x=>Math.round(x*100)/100;

export function teamIndex(ms){const B=new Map();for(const m of ms)for(const id of [m.h,m.a])(B.get(id)||B.set(id,[]).get(id)).push(m);for(const L of B.values())L.sort((a,b)=>a.t-b.t);return B}

// g: [waktu(detik), id lawan, nama lawan, kandang 1/0, gol, kebobolan, poin harapan, peringkat kekuatan lawan di liganya]
export function formCheck(M,B,id,t,{nm=()=>null,k=5}={}){const L=(B.get(id)||[]).filter(m=>m.t<t).slice(-k);if(L.length<k)return null;
  let pts=0,xp=0;const g=[];
  for(const m of L){const home=m.h===id?1:0,opp=home?m.a:m.h,gf=home?m.gh:m.ga,ga=home?m.ga:m.gh,p=gf>ga?3:gf===ga?1:0;
    const a=M.team.get(m.h),b=M.team.get(m.a);let e=null;
    if(a&&b){const q=predictModel(M,{h:m.h,a:m.a,l:m.l,n:m.n||0,t:m.t});e=home?(3*q.p[0]+q.p[1])/100:(3*q.p[2]+q.p[1])/100}
    const o=M.team.get(opp),R=o&&o.lg!=null?strengthRanks(M,o.lg):null;
    pts+=p;if(e!=null)xp+=e;g.push([Math.round(m.t/1000),opp,nm(opp),home,gf,ga,e==null?null:r2(e),R?R.get(opp)??null:null])}
  const ok=g.every(x=>x[6]!=null);return{pts,xp:ok?r2(xp):null,adj:ok?r2(pts-xp):null,g}}

// H2H gaya uji arsip: rata-rata selisih poin tuan rumah di ≤5 pertemuan terakhir (dalam data model), skala −1..1; minimal 2 pertemuan
export function h2hScore(B,h,a,t){const meet=(B.get(h)||[]).filter(m=>m.t<t&&(m.h===a||m.a===a)).slice(-5);if(meet.length<2)return null;
  let s=0;for(const m of meet){const home=m.h===h,gf=home?m.gh:m.ga,ga=home?m.ga:m.gh;s+=gf>ga?3:gf===ga?0:-3}return{v:r2(s/meet.length/3),n:meet.length}}
