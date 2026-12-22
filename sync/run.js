// Menu sync: reads every published Folia menu listed in menus.json and writes its data file
// (dinner: data/menu.json + data/map.jpg; the others: data/menus/<id>.json).
// A menu that fails to load, or looks too short, keeps its previous file. Dinner failing stops the run.
const fs = require("fs");
const path = require("path");
const { parseHTML } = require("linkedom");
const { parseMenu } = require("./parse.js");

const MENUS = JSON.parse(fs.readFileSync("menus.json", "utf8"));

async function syncOne(cfg) {
  const url = (cfg.id === "dinner" && process.env.MENU_URL) || cfg.url;
  const res = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 (folia-menu-guide daily sync)" } });
  if (!res.ok) throw new Error("could not load the published menu: HTTP " + res.status);
  const html = await res.text();
  const { document } = parseHTML(html);
  const m = parseMenu(document, html, cfg);
  const count = m.sections.reduce((a, s) => a + s.dishes.length, 0);
  if (count < (cfg.minDishes || 3)) throw new Error("only " + count + " dishes found. The menu layout may have changed, so the previous menu was kept");

  const out = cfg.data;
  fs.mkdirSync(path.dirname(out), { recursive: true });
  let prev = null;
  try { prev = JSON.parse(fs.readFileSync(out, "utf8")); } catch (e) {}

  if (cfg.id === "dinner" && m.mapUrl && (!prev || prev.mapSource !== m.mapUrl || !fs.existsSync("data/map.jpg"))) {
    const r = await fetch(m.mapUrl);
    if (r.ok) {
      const sharp = require("sharp");
      const buf = Buffer.from(await r.arrayBuffer());
      await sharp(buf).resize({ width: 1400, withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 82 }).toFile("data/map.jpg");
      console.log("Map image updated.");
    }
  }

  const content = { source: url, title: m.title, chefs: m.chefs, footer: m.footer, sections: m.sections, farms: m.farms, mapSource: cfg.id === "dinner" ? m.mapUrl : "", ...(m.notes && m.notes.length ? { notes: m.notes } : {}) };
  const strip = o => { const c = { ...o }; delete c.checkedAt; delete c.changedAt; return JSON.stringify(c); };
  const same = prev && strip(prev) === JSON.stringify(content);
  const now = new Date().toISOString();
  fs.writeFileSync(out, JSON.stringify({ ...content, checkedAt: now, changedAt: same ? prev.changedAt : now }, null, 1) + "\n");
  console.log(cfg.label + ": " + (same ? "no changes. " : "changed. ") + count + " dishes, " + m.sections.length + " sections.");
}

(async () => {
  let dinnerFailed = false;
  for (const cfg of MENUS) {
    try { await syncOne(cfg); }
    catch (e) {
      console.error(cfg.label + ": " + e.message);
      if (cfg.id === "dinner") dinnerFailed = true;
    }
  }
  if (dinnerFailed) process.exit(1);
})().catch(e => { console.error(e.message); process.exit(1); });
