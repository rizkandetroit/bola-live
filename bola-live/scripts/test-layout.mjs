// V81: tes tampilan di browser sungguhan — mengukur ukuran yang BENAR-BENAR tampil (bukan isi CSS-nya).
// Menangkap aturan CSS lama yang menimpa aturan baru (kejadian V79/V80: lebar 880px & header 48px kalah di web).
// Butuh Chrome/Chromium + paket playwright(-core). Lokasi bisa diatur: CHROME=/jalur/chrome  PW_DIR=/folder/node_modules
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const FX = f => readFileSync(join(here, "fixtures", "layout-" + f), "utf8");
const HTML = readFileSync(process.env.HTML_FILE || join(here, "..", "site", "index.html"), "utf8");

function loadPW() {
  const dirs = [process.env.PW_DIR, join(here, "..", "..", "node_modules"), join(here, "..", "node_modules"), "/opt/npm-tools/node_modules", "/usr/local/lib/node_modules", "/usr/lib/node_modules"].filter(Boolean);
  for (const d of dirs) for (const name of ["playwright-core", "playwright"]) {
    try { return createRequire(join(d, "x.js"))(name); } catch (e) {}
  }
  throw new Error("playwright(-core) tidak ditemukan — atur PW_DIR");
}
const chromePath = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find(p => p && existsSync(p));
if (!chromePath) throw new Error("Chrome tidak ditemukan — atur CHROME");

// ---------- data contoh (dibuat relatif terhadap sekarang) ----------
const W = 8 * 36e5, now = Date.now();
const ymd = t => new Date(t + W).toISOString().slice(0, 10);
const today = ymd(now);
function mk(i, dayOff, hour, st) {
  const t0 = Date.parse(ymd(now + dayOff * 864e5) + "T00:00:00Z") - W + hour * 36e5;
  const ph = 30 + (i * 7) % 45, pa = Math.max(8, 70 - ph - 5), pd = 100 - ph - pa;
  const lg = i % 3;
  return {
    id: "b" + (9000 + i), league: ["Premier League", "LaLiga", "Serie A"][lg], lgc: "", lc: ["ENG", "ESP", "ITA"][lg], utc: new Date(t0).toISOString(),
    status: st, score: st === "FT" ? [i % 3, (i + 1) % 2] : [null, null],
    home: { name: "Tuan Rumah " + i, crest: "" }, away: { name: "Tamu " + i, crest: "" }, src: "BSD", eid: 9000 + i, lid: 10 + lg, hid: 100 + i, aid: 200 + i,
    p: { h: ph, d: pd, a: pa, xg: [1.4, 1.1], ou: 52, bt: 50, engine: "bsd", pu: null, mv: null }, pick: ph >= pa ? "h" : "a", edge: Math.abs(ph - pa), level: "Kuat", est: true, tier: 2,
    note: "Prediksi model.", ab: { h: i % 4 ? [] : ["Pemain A", "Pemain B"], a: [], nh: i % 4 ? 0 : 2, na: 0 }, dx: 1,
    fm: [[2, 1, 3, 1, 0], [1, 1, 2, 2, 0]], l5: [3, 2], cf: { k: ["jelas", "cukup", "terbuka"][i % 3], hit: null, n: 32 }, why: []
  };
}
const matches = [];
for (let i = 0; i < 14; i++) matches.push(mk(i, 0, 8 + i, "NS"));
for (let i = 14; i < 22; i++) matches.push(mk(i, 1, 6 + i - 14, "NS"));
for (let i = 22; i < 28; i++) matches.push(mk(i, -1, 10 + i - 22, "FT"));
const ALL = { updated: new Date(now - 6e5).toISOString(), week: [ymd(now - 2 * 864e5), ymd(now + 7 * 864e5)], errors: [], matches, links: [], heavyAt: new Date(now - 6e5).toISOString(),
  act: { lean: false, drawCorr: false, stack: false, blend: false, rel: false, drawRule: true }, tiers: { 2: 28 }, nPred: 28, nLeagues: 3, bsd: {} };

// klasemen contoh (20 tim, zona, form) supaya tabel Klasemen benar-benar tergambar
const ZONES = [{ type: "qualification", label: "Liga Champions", from: 1, to: 4 }, { type: "promotion", label: "Liga Eropa", from: 5, to: 6 }, { type: "relegation", label: "Degradasi", from: 18, to: 20 }];
const LG = id => ({ id, name: ["Premier League", "LaLiga", "Serie A"][id - 10] || "Liga", country: { name: "England" }, season: null, grouped: false, zones: ZONES,
  standings: Array.from({ length: 20 }, (_, i) => ({ position: i + 1, team_id: 300 + i, team_name: "Klub Contoh " + (i + 1), pts: 45 - i * 2, played: 17, won: 14 - Math.floor(i / 2), drawn: 3, lost: Math.floor(i / 2), gf: 40 - i, ga: 12 + i, gd: 28 - 2 * i, xgd: 8.4 - i * .9,
    form: ["WWDLW", "LDWWL", "DDLWW"][i % 3], zone: ZONES.find(z => i + 1 >= z.from && i + 1 <= z.to) || null })),
  top: { scorers: [{ rank: 1, player_id: 1, player_name: "Pemain Satu", team_name: "Klub Contoh 1", value: 14 }], assists: [], yellowcards: [], redcards: [] }, updated: new Date(now).toISOString() });
const LEAGUES = { updated: new Date(now).toISOString(), leagues: [10, 11, 12].map(id => ({ id, name: LG(id).name, country: { name: "England" }, n: 20 })) };

// ---------- jalankan ----------
const pw = loadPW();
const browser = await pw.chromium.launch({ executablePath: chromePath, args: ["--no-sandbox"] });
const fails = [];
const ok = (c, m) => { if (!c) fails.push(m); };

async function open(w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript(() => { try { localStorage.setItem("blt", "biru-arang"); } catch (e) {} });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on("pageerror", e => errs.push(String(e.message || e)));
  await pg.route("**/*", r => {
    const u = new URL(r.request().url());
    if (u.hostname !== "bl.test") return r.abort();
    const f = u.pathname.replace(/^\/+/, "");
    if (f === "" || f === "index.html") return r.fulfill({ status: 200, contentType: "text/html", body: HTML });
    if (f === "all.json") return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(ALL) });
    if (f === "leagues.json") return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(LEAGUES) });
    const lgm = f.match(/^lg\/(\d+)\.json$/); if (lgm) return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(LG(+lgm[1])) });
    const fx = /^m\/\d+\.json$/.test(f) ? "m.json" : /^rekam-\d{4}-\d{2}\.json$/.test(f) ? "rekam.json" : ["bsd-eval.json", "laporan.json", "model-bl.json", "rekam-index.json"].includes(f) ? f : null;
    if (fx) return r.fulfill({ status: 200, contentType: "application/json", body: FX(fx) });
    return r.fulfill({ status: 404, contentType: "application/json", body: "null" });
  });
  await pg.goto("http://bl.test/index.html");
  await pg.waitForFunction(() => document.querySelectorAll("#list .c[data-mc]").length > 0, null, { timeout: 15000 });
  await pg.waitForTimeout(300);
  return { pg, ctx, errs };
}
const rect = (pg, sel) => pg.evaluate(s => { const e = document.querySelector(s); if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return { x: r.left, w: r.width, h: r.height, r: window.innerWidth - r.right }; }, sel);
const cols = pg => pg.evaluate(() => { const L = [...document.querySelectorAll("#list .g")].find(g => g.getClientRects().length && g.querySelector(".c")); if (!L) return 0; return new Set([...L.children].filter(c => c.getClientRects().length).map(c => Math.round(c.getBoundingClientRect().left))).size; });
const go = (pg, v) => pg.evaluate(v => { nav(v); window.scrollTo(0, 0); }, v).then(() => pg.waitForTimeout(250));

// laptop: 1280 & 1440
for (const w of [1280, 1440]) {
  const { pg, ctx, errs } = await open(w, 860);
  const jm = await rect(pg, ".jmain");
  ok(jm && jm.w <= 1041, `${w}: lebar Jadwal ${jm && Math.round(jm.w)}px (maks 1040)`);
  const tb = await rect(pg, "#themebtn");
  ok(tb && Math.round(tb.w) === 36 && Math.round(tb.h) === 36, `${w}: tombol tema ${tb && Math.round(tb.w)}x${tb && Math.round(tb.h)} (harus 36x36)`);
  ok(!(await rect(pg, "#bnav")), `${w}: menu bawah tidak boleh tampil di laptop`);
  for (const v of ["s", "k", "r", "e"]) {
    await go(pg, v);
    const b = await rect(pg, "#v-" + v);
    ok(b && b.w <= 881, `${w}: lebar #v-${v} ${b && Math.round(b.w)}px (maks 880)`);
    ok(b && Math.abs(b.x - b.r) <= 2, `${w}: #v-${v} tidak di tengah (kiri ${b && Math.round(b.x)}, kanan ${b && Math.round(b.r)})`);
  }
  await go(pg, "j");
  if (w >= 1360) {
    // >=1360: laga pertama dibuka otomatis di panel samping (sejak V77a) -> 1 kolom
    const p = await rect(pg, "#mcp");
    ok(p && p.w >= 380, `${w}: panel Match Center harus tampil di samping`);
    ok(await cols(pg) === 1, `${w}: panel terbuka -> Jadwal 1 kolom, tampil ${await cols(pg)}`);
    const x = await rect(pg, "#mcp .mcx");
    ok(x && x.w >= 44 && x.h >= 44, `${w}: tombol tutup panel minimal 44px`);
    if (x) await pg.click("#mcp .mcx"); else await pg.evaluate(() => closeMC());
    await pg.waitForTimeout(250);
    ok(!(await rect(pg, "#mcp")), `${w}: panel ditutup -> harus hilang`);
    ok(await cols(pg) === 2, `${w}: panel ditutup -> Jadwal kembali 2 kolom, tampil ${await cols(pg)}`);
    await pg.evaluate(() => draw()); await pg.waitForTimeout(250);
    ok(!(await rect(pg, "#mcp")), `${w}: panel yang ditutup tidak boleh terbuka sendiri saat data diperbarui`);
    await pg.click("#list .c[data-mc]"); await pg.waitForTimeout(300);
    ok(!!(await rect(pg, "#mcp")) && await cols(pg) === 1, `${w}: ketuk laga -> panel terbuka lagi, 1 kolom`);
    await pg.keyboard.press("Escape"); await pg.waitForTimeout(250);
    ok(!(await rect(pg, "#mcp")) && await cols(pg) === 2, `${w}: Esc menutup panel -> 2 kolom`);
  } else {
    ok(await cols(pg) === 2, `${w}: Jadwal harus 2 kolom, tampil ${await cols(pg)}`);
  }
  ok(!errs.length, `${w}: galat skrip: ${errs.join(" | ")}`);
  await ctx.close();
}

// HP 375
{
  const { pg, ctx, errs } = await open(375, 812);
  const hd = await rect(pg, ".hdr");
  ok(hd && Math.round(hd.h) === 48, `375: tinggi header ${hd && Math.round(hd.h)}px (harus 48)`);
  await pg.evaluate(() => { const b = document.querySelector(".hdot"); if (b && b.hidden) { b.hidden = false; b.className = "hdot ok"; } });   // data contoh tanpa health.json: titik dimunculkan untuk diukur
  const dot = await rect(pg, ".hdot");
  ok(dot && dot.w >= 44 && dot.h >= 44, `375: titik kesehatan ${dot && Math.round(dot.w)}x${dot && Math.round(dot.h)} (min 44)`);
  ok(await cols(pg) === 1, `375: Jadwal harus 1 kolom`);
  for (const v of ["j", "s", "k", "e", "r"]) {
    await go(pg, v);
    const small = await pg.evaluate(v => [...document.querySelectorAll("#v-" + v + " button,#v-" + v + " .chip,#v-" + v + " summary,#v-" + v + " select,.bnav button")]
      .filter(e => e.getClientRects().length && !e.closest("[data-tp]") && !e.hasAttribute("data-tp") && getComputedStyle(e).visibility !== "hidden")
      .map(e => { const r = e.getBoundingClientRect(); return { h: r.height, w: r.width, t: (e.className || e.tagName) + ":" + (e.textContent || "").trim().slice(0, 16) }; })
      .filter(r => r.h < 43.5 || r.w < 43.5).map(r => Math.round(r.w) + "x" + Math.round(r.h) + " " + r.t), v);
    ok(!small.length, `375 #v-${v}: tombol < 44px: ${small.slice(0, 5).join("; ")}`);
    const sw = await pg.evaluate(() => document.documentElement.scrollWidth);
    ok(sw <= 376, `375 #v-${v}: halaman melebar ke samping (${sw}px)`);
  }
  await go(pg, "j");
  const nb = await rect(pg, "#bnav");
  ok(nb && nb.h >= 56, `375: menu bawah harus tampil (tinggi ${nb && Math.round(nb.h)})`);
  ok(!errs.length, `375: galat skrip: ${errs.join(" | ")}`);
  await ctx.close();
}

// Cetak: Rangkuman mengikuti tanggal yang dipilih; "Semua" = hari ini (WITA)
{
  const { pg, ctx } = await open(1280, 860);
  const r = await pg.evaluate(() => { const a = rkList().td; S.dt = Object.keys({}).length ? "" : (function () { const d = new Date(Date.now() + 864e5 + 8 * 36e5); return d.toISOString().slice(0, 10); })(); const b = rkList().td; S.dt = ""; return [a, b]; });
  ok(r[0] === ymd(now - 6 * 36e5), `cetak "Semua" harus hari ini (WITA): ${r[0]}`);
  ok(r[1] === ymd(now + 864e5), `cetak tanggal dipilih: ${r[1]}`);
  // tampilan cetak: hitam-putih (tidak ada warna teks/latar/garis yang berwarna), tanpa emoji, hanya ringkasan yang tercetak
  await pg.evaluate(() => { const R = rkList(); document.getElementById("rk-print").innerHTML = prHtml(R, {}, {}, Date.now()); document.body.classList.add("prk"); });
  await pg.emulateMedia({ media: "print" });
  const pr = await pg.evaluate(() => {
    const sat = c => { const m = String(c).match(/[\d.]+/g); if (!m) return 0; const [r, g, b, a = 1] = m.map(Number); return +a === 0 ? 0 : Math.max(r, g, b) - Math.min(r, g, b); };
    const bad = [];
    document.querySelectorAll("#rk-print, #rk-print *").forEach(e => { const cs = getComputedStyle(e);
      for (const k of ["color", "backgroundColor", "borderLeftColor", "borderTopColor"]) if (sat(cs[k]) > 24) bad.push(k + " " + cs[k] + " " + e.tagName + "." + String(e.className).slice(0, 16) + "<" + String(e.parentElement.className).slice(0, 12));
      if (/linear-gradient\(.*rgb\((?!(\d+), \1, \1\))/.test(cs.backgroundImage)) bad.push("gradien " + String(e.className).slice(0, 16)); });
    const vis = [...document.body.children].filter(e => e.getClientRects().length && e.id !== "rk-print").map(e => e.id || e.className);
    return { bad: [...new Set(bad)], vis, n: document.querySelectorAll("#rk-print .p-m").length, emo: /[\u{1F300}-\u{1FAFF}\u2600-\u26FF]/u.test(document.getElementById("rk-print").textContent) };
  });
  ok(!pr.bad.length, `cetak harus hitam-putih: ${pr.bad.slice(0, 40).join("; ")}`);
  ok(!pr.vis.length, `cetak: bagian lain ikut tercetak: ${pr.vis.join(",")}`);
  ok(pr.n >= 10, `cetak: kartu laga kurang (${pr.n})`);
  ok(!pr.emo, "cetak: masih ada emoji");
  ok(!/@bottom-center\{content:"[^"]*[\u{1F300}-\u{1FAFF}\u2600-\u26FF]/u.test(HTML), "cetak: emoji di kaki halaman");
  await ctx.close();
}

// Kontras akhir: semua halaman + Match Center + menu Lainnya, 5 tema, HP 375 & laptop 1280
// (teks biasa >= 4,5 ; teks besar >= 3 ; warna latar dihitung dari tumpukan latar sesungguhnya)
const SCAN = (root) => {
  const cv = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const rgb = c => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = "#000"; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const lum = a => a.slice(0, 3).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
  const bgOf = el => { const st = []; for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c[3] > 0) st.push(c); if (c[3] >= 1) break; } let r = [255, 255, 255]; for (let i = st.length - 1; i >= 0; i--) { const c = st[i]; r = r.map((v, j) => c[j] * c[3] + v * (1 - c[3])); } return r; };
  const out = [];
  document.querySelectorAll(root).forEach(e => {
    if (!e.getClientRects().length) return;
    if (![...e.childNodes].some(x => x.nodeType === 3 && x.textContent.trim())) return;
    const cs = getComputedStyle(e); if (cs.visibility === "hidden" || +cs.opacity === 0) return;
    if (e.closest("[disabled],.off,[aria-hidden=true]")) return;   // tombol nonaktif tidak wajib memenuhi kontras (WCAG)
    const fg = rgb(cs.color), bg = bgOf(e), a = lum(fg.slice(0, 3).map((v, j) => v * fg[3] + bg[j] * (1 - fg[3]))), b = lum(bg);
    const cr = (Math.max(a, b) + .05) / (Math.min(a, b) + .05), fs = parseFloat(cs.fontSize), big = fs >= 18.6 || (fs >= 14 && +cs.fontWeight >= 700);
    if (cr < (big ? 3 : 4.5)) out.push(cr.toFixed(2) + " " + (String(e.className || e.tagName).slice(0, 20)) + ' "' + e.textContent.trim().slice(0, 18) + '"');
  });
  return [...new Set(out)];
};
const THEMES = ["biru-arang", "grafit-emas", "hijau-lapangan", "ungu-senja", "terang-siang"];
for (const w of [375, 1280]) {
  const { pg, ctx } = await open(w, w < 600 ? 812 : 860);
  const pages = [["j", "#v-j *"], ["s", "#v-s *"], ["k", "#v-k *"], ["r", "#v-r *"], ["e", "#v-e *"]];
  for (const [v, sel] of pages) {
    await go(pg, v);
    if (v === "k") { await pg.waitForTimeout(400); ok(await pg.evaluate(() => document.querySelectorAll("#v-k table.kl tr").length) >= 20, `${w}: tabel Klasemen tidak tergambar`); }
    await pg.evaluate(v => document.querySelectorAll("#v-" + v + " details").forEach(d => d.open = true), v);
    for (const th of THEMES) {
      await pg.evaluate(th => setTheme(th, false), th); await pg.waitForTimeout(60);
      const f = await pg.evaluate(SCAN, sel + ",.hdr *" + (w < 760 ? ",.bnav *" : ""));
      ok(!f.length, `kontras ${w} ${v}/${th}: ${f.length} teks kurang kontras: ${f.slice(0, 4).join("; ")}`);
    }
  }
  // Match Center (laci di HP, panel samping di laptop) — semua tab, semua lipatan dibuka
  await go(pg, "j");
  await pg.evaluate(() => { const c = document.querySelector("#list .c[data-mc]"); openMC(c.dataset.mc); });
  await pg.waitForTimeout(500);
  const tabs = await pg.evaluate(() => [...document.querySelectorAll("[data-mct]")].filter(b => b.getClientRects().length).map(b => b.dataset.mct));
  ok(tabs.length >= 2, `${w}: tab Match Center tidak ditemukan`);
  for (const t of tabs) {
    await pg.evaluate(t => { MC.tab = t; drawMC(findM(MC.id), MC.d); document.querySelectorAll("#mc details,#mcp details").forEach(d => d.open = true); }, t);
    await pg.waitForTimeout(80);
    for (const th of THEMES) {
      await pg.evaluate(th => setTheme(th, false), th); await pg.waitForTimeout(40);
      const f = await pg.evaluate(SCAN, "#mc *,#mcp *");
      ok(!f.length, `kontras ${w} Match Center tab ${t}/${th}: ${f.slice(0, 4).join("; ")}`);
    }
  }
  await pg.evaluate(() => closeMC());
  if (w < 760) {   // menu Lainnya (HP)
    await pg.evaluate(() => document.querySelector("[data-more]").click()); await pg.waitForTimeout(200);
    for (const th of THEMES) {
      await pg.evaluate(th => setTheme(th, false), th); await pg.waitForTimeout(40);
      const f = await pg.evaluate(SCAN, "#more *");
      ok(!f.length, `kontras ${w} menu Lainnya/${th}: ${f.slice(0, 4).join("; ")}`);
    }
  }
  await ctx.close();
}

await browser.close();
if (fails.length) { console.error("GAGAL test-layout:\n- " + fails.join("\n- ")); process.exit(1); }
console.log("test-layout V81 ukuran nyata ok");
