// V64: arsip laga selesai beberapa musim dari BSD untuk uji indikator (walk-forward). Sekali jalan, workflow manual.
// Hanya MEMBACA API. Hasil disimpan sebagai data INTERNAL (cache CI), tidak dipublikasikan ke web (lisensi BSD:
// boleh disimpan untuk riset/uji mundur, tidak boleh disebar ulang sebagai dataset).
// Kunci dari env BSD_API_KEY dan tidak pernah dicetak.
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
const KEY=(process.env.BSD_API_KEY||"").trim();
const BASE=(process.env.BSD_API||"https://sports.bzzoiro.com/api/v2").replace(/\/+$/,"");
const DIR=(process.env.ARSIP_DIR||"arsip").replace(/\/*$/,"/");
const FROM_YEAR=+(process.env.ARSIP_FROM_YEAR||2022);   // 22/23 = musim pemanasan model; uji mulai 23/24
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const hide=s=>KEY?String(s).split(KEY).join("***"):String(s);
// liga utama: [negara, pola nama]. Dicocokkan ke daftar liga BSD (ID tidak ditulis mati).
export const TARGET=[["England",/^Premier League$/],["England",/^Championship$/],["Spain",/^(La ?Liga|LaLiga)/i],["Italy",/^Serie A$/],["Germany",/^Bundesliga$/],
  ["France",/^Ligue 1$/],["Netherlands",/^Eredivisie$/],["Portugal",/^(Liga Portugal|Primeira Liga)( Betclic)?$/i],["Belgium",/^Pro League$/],["Brazil",/^Brasileir.o Serie A$/i]];
let calls=0;
async function get(url){for(let i=0;i<5;i++){calls++;const r=await fetch(url,{headers:{Accept:"application/json",...(KEY?{Authorization:"Token "+KEY}:{})},signal:AbortSignal.timeout(30000)});
  if(r.status===429||r.status>=500){await sleep(1500*(i+1));continue}const t=await r.text();if(!r.ok)throw new Error("HTTP "+r.status+" "+hide(t.slice(0,200)));return JSON.parse(t)}
  throw new Error("gagal: "+hide(url))}
async function pages(path,max=80){const out=[];let url=BASE+path,n=0;while(url&&n<max){const j=await get(url);n++;out.push(...(Array.isArray(j)?j:j.results||j.seasons||[]));url=Array.isArray(j)?null:j.next||null;
  if(url&&!/^https?:/.test(url))url=new URL(url,BASE).toString();await sleep(150)}return out}
export const rowOf=e=>{const gh=Number(e.home_score),ga=Number(e.away_score),t=Date.parse(e.event_date);
  if(e.status!=="finished"||!Number.isFinite(gh)||!Number.isFinite(ga)||!Number.isFinite(t)||e.home_team_id==null||e.away_team_id==null)return null;
  return[e.id,Math.round(t/1000),e.league_id,e.home_team_id,e.away_team_id,gh,ga,e.is_neutral_ground?1:0,e.season_id??null]};

async function main(){
  if(!KEY){console.error("BSD_API_KEY tidak ada");process.exit(1)}
  mkdirSync(DIR,{recursive:true});
  let prev=null;try{prev=JSON.parse(readFileSync(DIR+"arsip.json","utf8"))}catch{}
  const done=new Set(prev&&prev.done||[]),rows=new Map((prev&&prev.rows||[]).map(r=>[r[0],r]));
  const L=await pages("/leagues/?limit=200",5),picked=[];
  for(const [c,re] of TARGET){const x=L.find(l=>(l.country||"")===c&&re.test(l.name||"")&&!l.is_women);if(x)picked.push(x);else console.log("liga tidak ketemu:",c,re)}
  console.log("liga:",picked.map(l=>l.id+" "+l.name).join(" · "));
  const now=Date.now(),info=[];
  for(const l of picked){const S=(await pages(`/leagues/${l.id}/seasons/`,5)).filter(s=>s.year>=FROM_YEAR).sort((a,b)=>a.year-b.year);
    for(const s of S){const key=l.id+":"+s.id;if(done.has(key)){info.push([l.name,s.name,"(cache)"]);continue}
      const ev=await pages(`/events/?league_id=${l.id}&season_id=${s.id}&status=finished&limit=200`);let n=0;for(const e of ev){const r=rowOf(e);if(r){rows.set(r[0],r);n++}}
      info.push([l.name,s.name,n]);if(Date.parse(s.end_date)<now-30*864e5)done.add(key)}}   // musim yang sudah lama selesai tidak diambil ulang
  const R=[...rows.values()].sort((a,b)=>a[1]-b[1]);
  writeFileSync(DIR+"arsip.json",JSON.stringify({v:1,updated:new Date(now).toISOString(),leagues:picked.map(l=>[l.id,l.name,l.country]),done:[...done],rows:R}));
  for(const x of info)console.log(" ",x.join(" · "));
  console.log("total laga:",R.length,"· panggilan API:",calls)}
if(import.meta.url===`file://${process.argv[1]}`)await main();
