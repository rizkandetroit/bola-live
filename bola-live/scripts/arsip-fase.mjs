// V71 (Tahap 1): uji arsip "Fase musim & risiko" — tanpa kebocoran.
//  Peluang = Model BL dilatih ulang tiap pekan dari laga sebelumnya (rollingBacktest). Klasemen, form 5 laga, fase musim, jadwal
//  dihitung oleh fase.mjs hanya dari laga sebelum kick-off. Favorit: (A) "tab Favorit" = peluang tidak kalah >= 80%,
//  (B) "terverifikasi-mirip" = peluang menang >= 70%. Untuk tiap aturan: jumlah laga & % menang & % seri sebelum/sesudah,
//  plus selisih % menang laga yang dicoret vs yang lolos ± galat baku. Catatan: arsip hanya berisi 10 liga (tanpa piala/Eropa),
//  jadi aturan piala & "main di Eropa" tidak bisa diuji di sini (diuji dari data live).
import {readFileSync,writeFileSync,appendFileSync} from "node:fs";
import {rollingBacktest,DEF} from "./model.mjs";
import {faseInfo,tandaOf} from "./fase.mjs";

// pw = rata-rata peluang menang menurut model (perkiraan). win - pw < 0 berarti kelompok itu lebih jelek dari yang diperkirakan model:
// itulah yang menunjukkan aturan menambah informasi baru, bukan sekadar memilih favorit yang peluangnya memang lebih kecil.
const st=(L)=>{const n=L.length,w=L.filter(r=>r.won).length,d=L.filter(r=>r.draw).length,pw=L.reduce((s,r)=>s+r.w,0);
  return{n,win:n?Math.round(w/n*1000)/10:null,draw:n?Math.round(d/n*1000)/10:null,pw:n?Math.round(pw/n*10)/10:null}};
// selisih % menang: laga yang LOLOS aturan minus laga yang DICORET (positif = aturan menaikkan % menang), galat baku dua proporsi
export function diff(keep,drop){const a=st(keep),b=st(drop);if(!a.n||!b.n)return{gain:null,se:null};const p1=a.win/100,p2=b.win/100;
  return{gain:Math.round((p1-p2)*1000)/10,se:Math.round(Math.sqrt(p1*(1-p1)/a.n+p2*(1-p2)/b.n)*1000)/10}}

export const RULES=[
  ["favorit palsu (kalah ≥3 dari 5 laga ATAU form 5 laga lebih jelek dari lawan)",r=>!r.T.palsu],
  ["kalah ≥3 dari 5 laga terakhir",r=>!r.T.kalah3],
  ["form 5 laga lebih jelek dari lawan",r=>!r.T.formLebihJelek],
  ["harus lebih bagus dari lawan (posisi DAN form 5 laga)",r=>r.T.lebihBagus],
  ["bukan awal musim (<15%)",r=>r.T.ph!=="awal"],
  ["bukan akhir musim (>85%)",r=>r.T.ph!=="akhir"],
  ["hanya tengah musim",r=>r.T.ph==="tengah"],
  ["motivasi: favorit sudah aman/juara/degradasi (akhir musim)",r=>!r.T.motTurun],
  ["motivasi: favorit aman/juara vs lawan berjuang",r=>!r.T.motLawanJuang],
  ["jadwal padat (<4 hari sejak laga sebelumnya)",r=>!r.T.pad],
  ["rotasi (laga besar ≤3 hari sesudahnya)",r=>!r.T.rot],
  ["jadwal padat DAN rotasi sekaligus",r=>!r.T.padRot]];

export function analyse(rows){const out={};
  for(const [nm,defn] of [["A",r=>r.nl>=80],["B",r=>r.w>=70]]){const F=rows.filter(defn),base=st(F);
    const rules=RULES.map(([name,keep])=>{const K=F.filter(keep),Dp=F.filter(r=>!keep(r));return{name,before:base,after:st(K),drop:st(Dp),...diff(K,Dp)}});
    const ph={};for(const k of ["awal","tengah","akhir","lanjut"])ph[k]=st(F.filter(r=>r.T.ph===k));ph.kosong=st(F.filter(r=>r.T.ph==null));
    const mo={};for(const r of F){const k=new Date(r.t+8*36e5).toISOString().slice(5,7);(mo[k]=mo[k]||[]).push(r)}
    const month=Object.fromEntries(Object.keys(mo).sort().map(k=>[k,st(mo[k])]));
    const tg={padat:st(F.filter(r=>r.T.pad)),rotasi:st(F.filter(r=>r.T.rot)),palsu:st(F.filter(r=>r.T.palsu)),bukanPalsu:st(F.filter(r=>!r.T.palsu)),
      kalah3:st(F.filter(r=>r.T.kalah3)),mot:{aman:st(F.filter(r=>r.T.motF==="aman")),juara:st(F.filter(r=>r.T.motF==="juara")),berjuang:st(F.filter(r=>r.T.motF==="berjuang")),degradasi:st(F.filter(r=>r.T.motF==="degradasi"))}};
    out[nm]={base,rules,ph,month,tg}}
  out.semua=st(rows);return out}

export function buildRows(ms,P,from){const FI=faseInfo(ms),R=[];
  for(const m of ms){if(m.t<from)continue;const p=P.get(m.id),F=FI.get(m.id);if(!p||!F)continue;
    const vh=p[0]+p[1],va=p[2]+p[1],home=vh>=va,s=home?0:2,T=tandaOf(F,s);
    const won=home?m.gh>m.ga:m.ga>m.gh;R.push({id:m.id,t:m.t,l:m.l,nl:home?vh:va,w:p[s],won,draw:m.gh===m.ga,T})}
  return R}

export function report(A){const L=[],f=x=>x.n?`${x.n} laga · menang ${x.win}% (perkiraan model ${x.pw}%) · seri ${x.draw}%`:"0 laga";
  for(const k of ["A","B"]){const a=A[k];L.push("",k==="A"?"== Favorit tab (tidak kalah ≥80%) ==":"== Favorit peluang menang ≥70% ==","semua: "+f(a.base));
    L.push("-- per fase --");for(const [p,x] of Object.entries(a.ph))L.push(`  ${p}: ${f(x)}`);
    L.push("-- per bulan (WITA) --");for(const [m,x] of Object.entries(a.month))L.push(`  bulan ${m}: ${f(x)}`);
    L.push("-- aturan (sebelum -> sesudah; selisih % menang lolos vs dicoret ± galat baku) --");
    for(const r of a.rules)L.push(`  ${r.name}: ${r.before.n} -> ${r.after.n} laga · menang ${r.before.win}% -> ${r.after.win}% · seri ${r.before.draw}% -> ${r.after.draw}% · dicoret: ${f(r.drop)} · selisih ${r.gain} ±${r.se}${r.gain!=null&&r.gain>2*r.se?" ✅ nyata":" (belum terbukti)"}`);
    L.push(`-- tanda -- padat: ${f(a.tg.padat)} | rotasi: ${f(a.tg.rotasi)} | favorit palsu: ${f(a.tg.palsu)} | bukan palsu: ${f(a.tg.bukanPalsu)} | kalah ≥3/5: ${f(a.tg.kalah3)}`);
    L.push(`-- motivasi akhir musim -- aman: ${f(a.tg.mot.aman)} | juara: ${f(a.tg.mot.juara)} | berjuang: ${f(a.tg.mot.berjuang)} | degradasi: ${f(a.tg.mot.degradasi)}`)}
  return L.join("\n")}

async function main(){const dir=(process.env.ARSIP_DIR||"arsip").replace(/\/*$/,"/"),A0=JSON.parse(readFileSync(dir+"arsip.json","utf8"));
  const ms=A0.rows.map(r=>({id:r[0],t:r[1]*1000,l:r[2],h:r[3],a:r[4],gh:r[5],ga:r[6],n:r[7]||0,se:r[8]??null}));
  const from=Date.parse(process.env.ARSIP_TEST_FROM||"2023-08-01"),t0=Date.now();
  const bt=rollingBacktest(ms,from,Date.now(),{...DEF,hl:120},7),P=new Map(bt.map(r=>[r.id,r.p]));
  const rows=buildRows(ms,P,from),A=analyse(rows),txt=`Uji arsip fase musim & risiko: ${rows.length} laga (${new Date(from).toISOString().slice(0,10)} s.d. sekarang), Model BL walk-forward\n`+report(A);
  console.log(txt);console.log(`(${Math.round((Date.now()-t0)/1000)} dtk)`);
  if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,"```\n"+txt+"\n```\n");
  const out=process.env.ARSIP_OUT||"uji-fase.json",J=JSON.stringify({updated:new Date().toISOString(),n:rows.length,from:new Date(from).toISOString(),src:"arsip 10 liga, Model BL walk-forward",...A});writeFileSync(out,J);
  console.log("UJI_FASE_JSON "+J)}   // dibaca dari log Actions untuk disalin ke site/uji-fase.json
if(import.meta.url===`file://${process.argv[1]}`)await main();
