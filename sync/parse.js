// Reads a published Folia menu (ohbz design page) into plain data.
// Works with any DOM: the browser's DOMParser or linkedom in the daily GitHub job.
// opts.id picks the section order: "dinner" keeps the printed dinner layout; other menus use a general order.
// Menu blocks with no heading (e.g. most of lunch, the desserts) are grouped under the menu's own name (opts.label).
// Text laid out outside menu blocks (e.g. the dessert menu's spirits page) is not read.
function parseMenu(doc, html, opts) {
  opts = opts || {};
  const T = e => (e && e.textContent || "").replace(/\s+/g, " ").trim();
  const DINNER = ["snacks", "first course", "main course", "for two", "sides", "dessert"];
  const FOOD = ["snacks", "first course", "first", "main course", "main", "for two", "plates", "sandwiches", "salads", "pasta", "sides"];
  const DRINKS = ["coffee counter", "juice bar", "brunch", "from the house", "low abv", "zero proof", "featured glass", "featured bottles"];
  const fallback = String(opts.label || "").toLowerCase();
  const sections = [];
  let farms = [], loose = null;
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
    if (/farm|purveyor/.test(title)) { farms = out.flatMap(s => s.dishes.map(d => ({ name: d.name, lines: d.lines }))); continue; }
    for (const s of out) {
      if (!s.dishes.length) continue;
      if (s.title) { sections.push(s); continue; }
      if (opts.id === "dinner" || !fallback) continue; // dinner: unchanged behaviour
      if (!loose) { loose = { title: fallback, dishes: [], loose: true }; sections.push(loose); }
      loose.dishes.push(...s.dishes);
    }
  }
  const rank = s => {
    if (opts.id === "dinner") { const i = DINNER.indexOf(s.title); return i < 0 ? 99 : i; }
    if (s.loose) return 40;
    if (s.title === "dessert") return 41;
    let i = FOOD.indexOf(s.title); if (i >= 0) return i;
    i = DRINKS.indexOf(s.title); if (i >= 0) return 60 + i;
    return /wine|btg|beer|cocktail|spirit/.test(s.title) ? 80 : 50;
  };
  // opts.skip: words that drop a section by its heading, e.g. ["wine"] drops the dessert menu's wines
  const skip = (opts.skip || []).map(w => String(w).toLowerCase());
  for (let i = sections.length - 1; i >= 0; i--) if (skip.some(w => sections[i].title.includes(w))) sections.splice(i, 1);
  sections.sort((a, b) => rank(a) - rank(b));
  for (const s of sections) delete s.loose;
  const looseText = [...doc.querySelectorAll("p")].filter(p => !p.closest(".wrapper")).map(T).filter(Boolean);
  const chefs = looseText.filter(t => /chef|rao|palmer|kim/i.test(t)).map(t => /^chef/i.test(t) ? t : "chef " + t);
  const footer = looseText.find(t => /course/i.test(t)) || "";
  const title = T(doc.querySelector("title"));
  const m = (html || "").match(/https:\/\/[^"'\s)]*maponly[^"'\s)]*\.(?:png|jpe?g|webp)/i);
  return { title, chefs, footer, sections, farms, mapUrl: m ? m[0] : "" };
}
if (typeof module !== "undefined") module.exports = { parseMenu };
