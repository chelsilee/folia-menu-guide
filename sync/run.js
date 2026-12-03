// Daily menu sync: reads the published Folia dinner menu and writes data/menu.json (+ data/map.jpg).
const fs = require("fs");
const { parseHTML } = require("linkedom");
const { parseMenu } = require("./parse.js");

const MENU_URL = process.env.MENU_URL || "https://ohbz.com/design/350066e8-0825-462e-b390-770efda9d4d5?embed=true";
const OUT = "data/menu.json";

(async () => {
  const res = await fetch(MENU_URL, { headers: { "user-agent": "Mozilla/5.0 (folia-menu-guide daily sync)" } });
  if (!res.ok) throw new Error("Could not load the published menu: HTTP " + res.status);
  const html = await res.text();
  const { document } = parseHTML(html);
  const m = parseMenu(document, html);
  const count = m.sections.reduce((a, s) => a + s.dishes.length, 0);
  if (count < 10) throw new Error("Only " + count + " dishes found. The menu layout may have changed, so the previous menu was kept.");

  fs.mkdirSync("data", { recursive: true });
  let prev = null;
  try { prev = JSON.parse(fs.readFileSync(OUT, "utf8")); } catch (e) {}

  if (m.mapUrl && (!prev || prev.mapSource !== m.mapUrl || !fs.existsSync("data/map.jpg"))) {
    const r = await fetch(m.mapUrl);
    if (r.ok) {
      const sharp = require("sharp");
      const buf = Buffer.from(await r.arrayBuffer());
      await sharp(buf).resize({ width: 1400, withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 82 }).toFile("data/map.jpg");
      console.log("Map image updated.");
    }
  }

  const content = { source: MENU_URL, title: m.title, chefs: m.chefs, footer: m.footer, sections: m.sections, farms: m.farms, mapSource: m.mapUrl };
  const strip = o => { const c = { ...o }; delete c.checkedAt; delete c.changedAt; return JSON.stringify(c); };
  const same = prev && strip(prev) === JSON.stringify(content);
  const now = new Date().toISOString();
  fs.writeFileSync(OUT, JSON.stringify({ ...content, checkedAt: now, changedAt: same ? prev.changedAt : now }, null, 1) + "\n");
  console.log((same ? "No menu changes. " : "Menu changed. ") + count + " dishes, " + m.sections.length + " sections.");
})().catch(e => { console.error(e.message); process.exit(1); });
