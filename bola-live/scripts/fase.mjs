// V71 (Tahap 1, label saja): Fase musim & risiko per laga — dihitung HANYA dari laga sebelum kick-off (tanpa kebocoran).
// Dipakai sama persis di uji arsip (arsip-fase.mjs) dan di situs (bsd.mjs -> pred[eid].fs).
//  ms: [{id,t,l,h,a,gh,ga,se?}] — laga selesai (gh/ga angka) dan boleh juga laga mendatang (gh/ga null) untuk jadwal berikutnya.
//  o.cup(l) -> true bila liga = piala domestik; o.eu(l) -> true bila kompetisi antarklub Eropa/benua.
import {seasonKeys} from "./model.mjs";
const DAY=864e5,pts=(f,a)=>f>a?3:f===a?1:0;
export const FASE={awal:"Awal musim",tengah:"Tengah musim",akhir:"Akhir musim",lanjut:"Playoff / fase lanjutan",piala:"Laga piala"};

export function faseInfo(ms,o={}){const cup=o.cup||(()=>false),eu=o.eu||(()=>false),done=m=>Number.isFinite(m.gh)&&Number.isFinite(m.ga);
  const S=ms.slice().sort((a,b)=>a.t-b.t),sk=seasonKeys(S),teamsOf=new Map();
  for(const m of S){const k=sk.get(m.id);const s=teamsOf.get(k)||teamsOf.set(k,new Set()).get(k);s.add(m.h);s.add(m.a)}   // daftar peserta musim = jadwal, bukan hasil
  const TB=new Map(),tb=k=>TB.get(k)||TB.set(k,new Map()).get(k),row=(T,id)=>T.get(id)||T.set(id,{p:0,gd:0,gf:0,n:0}).get(id);
  const last=new Map(),dom=new Map(),games=new Map();   // laga terakhir tim, musim liga domestik terakhir tim, daftar laga tim (urut waktu)
  for(const m of S)for(const id of [m.h,m.a])(games.get(id)||games.set(id,[]).get(id)).push(m);
  const rankIn=(T,id)=>{const ord=[...T.entries()].sort((x,y)=>y[1].p-x[1].p||y[1].gd-x[1].gd||y[1].gf-x[1].gf);return{ord,rk:new Map(ord.map(([i],k)=>[i,k+1]))}};
  const out=new Map();let i=0;
  while(i<S.length){let j=i;while(j<S.length&&S[j].t===S[i].t)j++;
    for(let k=i;k<j;k++){const m=S[k],key=sk.get(m.id),T=tb(key),N=teamsOf.get(key).size,R=(N-1)*2,isC=cup(m.l),isE=eu(m.l);
      const {ord,rk}=rankIn(T,m.h),side=id=>{const r=T.get(id)||{p:0,n:0};return{id,p:r.p,n:r.n,rk:rk.get(id)||null}},H=side(m.h),A=side(m.a);
      let ph=null,pr=null;
      if(isC)ph="piala";else if(isE)ph="lanjut";
      else if(N>=6&&R>=10){const pl=(H.n+A.n)/2;pr=[Math.round(pl*10)/10,R,Math.round(pl/R*1000)/10];ph=pl>R?"lanjut":pl/R<.15?"awal":pl/R>.85?"akhir":"tengah"}
      const mot=ph==="akhir"?[motOf(ord,T,m.h,N,R),motOf(ord,T,m.a,N,R)]:null;
      const tm=id=>{const G=games.get(id)||[],pv=[...G].reverse().find(g=>g.t<m.t&&done(g)),nx=G.find(g=>g.t>m.t);
        const L5=G.filter(g=>g.t<m.t&&done(g)).slice(-5).map(g=>{const home=g.h===id,f=home?g.gh:g.ga,a=home?g.ga:g.gh;return pts(f,a)});
        const rest=pv?Math.round((m.t-pv.t)/DAY*10)/10:null,next=nx?Math.round((nx.t-m.t)/DAY*10)/10:null;
        const euNear=G.some(g=>g.id!==m.id&&eu(g.l)&&Math.abs(g.t-m.t)<=3*DAY);
        const nxBig=!!(nx&&next!=null&&next<=3&&(eu(nx.l)||(()=>{const k2=sk.get(nx.id),T2=TB.get(k2);if(!T2)return false;const opp=nx.h===id?nx.a:nx.h,r2=rankIn(T2,opp).rk.get(opp);return r2!=null&&r2<=4})()));
        const d=dom.get(id),dT=d&&TB.get(d),drk=dT?rankIn(dT,id).rk.get(id):null;
        return{rest,next,euNear,nxBig,f5:L5.length?[L5.filter(x=>x===3).length,L5.filter(x=>x===1).length,L5.filter(x=>x===0).length,L5.reduce((s,x)=>s+x,0),L5.length,L5.slice(-3).filter(x=>x===1).length]:null,   // [m,s,k,poin,jumlah,seri dari 3 terakhir]
          dom:isC&&dT?[drk,teamsOf.get(d).size]:null}};
      const th=tm(m.h),ta=tm(m.a);
      const pad=[th,ta].map(x=>(x.rest!=null&&x.rest<4)||x.euNear),rot=[th,ta].map(x=>isC||x.nxBig);
      out.set(m.id,{ph,pr,n:N,rk:[H.rk,A.rk],pl:[H.n,A.n],mot,rest:[th.rest,ta.rest],next:[th.next,ta.next],eu:[th.euNear,ta.euNear],nxb:[th.nxBig,ta.nxBig],pad,rot,f5:[th.f5,ta.f5],dom:isC?[th.dom,ta.dom]:null})}
    for(let k=i;k<j;k++){const m=S[k];if(!done(m))continue;const key=sk.get(m.id),T=tb(key),h=row(T,m.h),a=row(T,m.a);
      h.n++;a.n++;h.gf+=m.gh;a.gf+=m.ga;h.gd+=m.gh-m.ga;a.gd+=m.ga-m.gh;if(m.gh>m.ga)h.p+=3;else if(m.gh<m.ga)a.p+=3;else{h.p++;a.p++}
      if(!cup(m.l)&&!eu(m.l)){dom.set(m.h,key);dom.set(m.a,key)}}
    i=j}
  return out}

// Motivasi akhir musim (perkiraan; zona dihitung dari jumlah tim: degradasi ±15% terbawah, zona atas (Eropa/promosi) ±30% teratas).
//  juara = poin tak terkejar posisi 2 · aman = tak bisa turun ke zona degradasi DAN tak bisa naik ke zona atas · degradasi = pasti turun · berjuang = lainnya
export function motOf(ord,T,id,N,R){const rem=x=>Math.max(0,R-(T.get(x)?T.get(x).n:0)),P=x=>T.get(x)?T.get(x).p:0;
  const rn=Math.max(1,Math.round(N*.15)),top=Math.max(1,Math.round(N*.3)),pos=ord.findIndex(([x])=>x===id)+1;if(!pos)return null;
  const me=P(id),mx=me+3*rem(id),at=k=>ord[k-1]?ord[k-1][0]:null;
  if(pos===1&&ord[1]&&me>P(ord[1][0])+3*rem(ord[1][0]))return"juara";
  const lastSafe=at(N-rn);if(lastSafe!=null&&lastSafe!==id&&mx<P(lastSafe))return"degradasi";
  const firstRel=at(N-rn+1),kTop=at(top);
  const safeDown=firstRel==null||firstRel===id?false:me>P(firstRel)+3*rem(firstRel);
  const noUp=kTop==null||kTop===id?false:mx<P(kTop);
  if(safeDown&&noUp)return"aman";
  return"berjuang"}

// Tanda untuk tim favorit (sisi s: 0 kandang, 2 tandang) dari info fase.
export function tandaOf(F,s){if(!F)return null;const i=s===0?0:1,o=1-i,f=F.f5?F.f5[i]:null,g=F.f5?F.f5[o]:null;
  return{ph:F.ph,palsu:!!(f&&(f[2]>=3||(g&&f[3]<g[3]))),kalah3:!!(f&&f[2]>=3),formLebihJelek:!!(f&&g&&f[3]<g[3]),
    lebihBagus:!!(F.rk[i]!=null&&F.rk[o]!=null&&F.rk[i]<F.rk[o]&&f&&g&&f[3]>g[3]),
    pad:!!(F.pad&&F.pad[i]),rot:!!(F.rot&&F.rot[i]),padRot:!!(F.pad&&F.pad[i]&&F.rot&&F.rot[i]),
    motF:F.mot?F.mot[i]:null,motL:F.mot?F.mot[o]:null,
    motTurun:!!(F.mot&&["aman","juara","degradasi"].includes(F.mot[i])),motLawanJuang:!!(F.mot&&["aman","juara"].includes(F.mot[i])&&F.mot[o]==="berjuang")}}
