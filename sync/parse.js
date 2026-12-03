// Reads the published Folia dinner menu (ohbz design page) into plain data.
// Works with any DOM: the browser's DOMParser or linkedom in the daily GitHub job.
function parseMenu(doc, html) {
  const T = e => (e && e.textContent || "").replace(/\s+/g, " ").trim();
  const ORDER = ["snacks", "first course", "main course", "for two", "sides", "dessert"];
  const sections = [];
  let farms = [];
  for (const w of doc.querySelectorAll(".wrapper")) {
    const items = w.querySelector(".items");
    if (!items) continue;
    const title = T(w.querySelector(".mo-name")).toLowerCase();
    const out = [];
    let cur = null;
    const start = t => { cur = { title: t, dishes: [] }; out.push(cur); };
    if (title) start(title);
    for (const it of items.children) {
      if (it.classList.contains("mo-subheader")) { start(T(it).toLowerCase()); continue; }
      const name = T(it.querySelector(".name"));
      if (!name) continue;
      if (!cur) start("");
      const price = T(it.querySelector(".price"));
      const lines = [...it.querySelectorAll(".description p")].map(T).filter(Boolean);
      cur.dishes.push({ name, price, lines });
    }
    if (/farm|purveyor/.test(title)) farms = out.flatMap(s => s.dishes.map(d => ({ name: d.name, lines: d.lines })));
    else sections.push(...out.filter(s => s.title && s.dishes.length));
  }
  const rank = t => { const i = ORDER.indexOf(t); return i < 0 ? 99 : i; };
  sections.sort((a, b) => rank(a.title) - rank(b.title));
  const loose = [...doc.querySelectorAll("p")].filter(p => !p.closest(".wrapper")).map(T).filter(Boolean);
  const chefs = loose.filter(t => /chef|rao|palmer|kim/i.test(t)).map(t => /^chef/i.test(t) ? t : "chef " + t);
  const footer = loose.find(t => /course/i.test(t)) || "";
  const title = T(doc.querySelector("title"));
  const m = (html || "").match(/https:\/\/[^"'\s)]*maponly[^"'\s)]*\.(?:png|jpe?g|webp)/i);
  return { title, chefs, footer, sections, farms, mapUrl: m ? m[0] : "" };
}
if (typeof module !== "undefined") module.exports = { parseMenu };
