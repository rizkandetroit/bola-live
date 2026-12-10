// V73 (Tahap 3): form tim dari hasil BSD (results.json, semua kompetisi termasuk Eropa & piala) — hanya laga SEBELUM waktu t.
// Dipakai untuk: filter "kalah ≥3 dari 5" (sumber form yang lebih luas dari Model BL), label, rekam jejak (dikunci pra-laga), uji live.
// Hasil per tim: [menang, seri, kalah (5 laga terakhir), seri dari 3 laga terakhir, main di kompetisi Eropa ≤4 hari sebelumnya (0/1)]
// atau null bila belum ada 5 laga selesai.
export function teamGames(rows){const G=new Map(),add=(id,x)=>{if(id==null)return;(G.get(id)||G.set(id,[]).get(id)).push(x)};
  for(const r of rows||[]){if(!r||r[5]==null||r[6]==null)continue;const t=r[1]*1000;add(r[3],[t,r[5],r[6],r[2]]);add(r[4],[t,r[6],r[5],r[2]])}
  for(const L of G.values())L.sort((a,b)=>a[0]-b[0]);return G}
export function formFeat(G,id,t,isEu=()=>false){const L=G&&G.get(id);if(!L)return null;let i=L.length;while(i>0&&L[i-1][0]>=t)i--;   // hanya laga sebelum t
  if(i<5)return null;const P=L.slice(i-5,i),res=P.map(g=>g[1]>g[2]?0:g[1]===g[2]?1:2);
  const eu4=L.slice(0,i).some(g=>t-g[0]<=4*864e5&&isEu(g[3]))?1:0;
  return[res.filter(x=>x===0).length,res.filter(x=>x===1).length,res.filter(x=>x===2).length,res.slice(-3).filter(x=>x===1).length,eu4]}
