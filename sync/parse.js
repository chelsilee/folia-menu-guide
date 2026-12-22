// Reads a published Folia menu (ohbz design page) into plain data.
// Works with any DOM: the browser's DOMParser or linkedom in the daily GitHub job.
// opts (one entry of menus.json):
//   id "dinner" keeps the printed dinner order and output exactly as before.
//   Other menus keep the page's own order. A block with no heading joins the section before it
//   (breakfast's pastries under Sides); leading headingless blocks become one section named after
//   the menu (opts.label) marked plain:true, so the guide shows no heading for it. Each dish carries
//   b, the block it came from inside its section, so the guide can lay blocks out like the page.
//   opts.skip drops sections whose heading contains one of its words.
// Text laid out outside menu blocks (e.g. the dessert menu's spirits page) is not read as dishes.
function parseMenu(doc, html, opts) {
  opts = opts || {};
  const T = e => (e && e.textContent || "").replace(/\s+/g, " ").trim();
  const DINNER = ["snacks", "first course", "main course", "for two", "sides", "dessert"];
  const dinner = opts.id === "dinner";
  const fallback = String(opts.label || "").toLowerCase();
  const sections = [];
  let farms = [], plain = null, last = null;
  for (const w of doc.querySelectorAll(".wrapper")) {
    const items = w.querySelector(".items");
    if (!items) continue;
    const title = T(w.querySelector(".mo-name")).toLowerCase();
    const sub = T(w.querySelector(".mo-notes"));
    const out = [];
    let cur = null;
    const start = (t, s) => { cur = { title: t, dishes: [] }; if (s && !dinner) cur.sub = s; out.push(cur); };
    if (title) start(title, sub);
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
      if (s.title) { if (!dinner) s.dishes.forEach(d => d.b = 0); s.blocks = 1; sections.push(s); last = s; continue; }
      if (dinner || !fallback) continue; // dinner: unchanged behaviour
      const into = last || plain || (plain = (sections.push({ title: fallback, plain: true, dishes: [], blocks: 0 }), sections[sections.length - 1]));
      const b = into.blocks++;
      into.dishes.push(...s.dishes.map(d => ({ ...d, b })));
    }
  }
  const skip = (opts.skip || []).map(w => String(w).toLowerCase());
  for (let i = sections.length - 1; i >= 0; i--) if (skip.some(w => sections[i].title.includes(w))) sections.splice(i, 1);
  if (dinner) { const rank = s => { const i = DINNER.indexOf(s.title); return i < 0 ? 99 : i; }; sections.sort((a, b) => rank(a) - rank(b)); }
  for (const s of sections) delete s.blocks;
  const looseText = [...doc.querySelectorAll("p")].filter(p => !p.closest(".wrapper")).map(T).filter(Boolean);
  const chefs = looseText.filter(t => /chef|rao|palmer|kim/i.test(t)).map(t => /^chef/i.test(t) ? t : "chef " + t);
  const footer = looseText.find(t => /course/i.test(t)) || "";
  const out = { title: T(doc.querySelector("title")), chefs, footer, sections, farms };
  // short page lines such as "NEIGHBOR NIGHT NORTH" and the date, for the guide's header
  if (!dinner) out.notes = [...new Set(looseText.filter(t => t.length < 40 && /^(neighbor night|(mon|tues|wednes|thurs|fri|satur|sun)day\b)/i.test(t)))];
  const m = (html || "").match(/https:\/\/[^"'\s)]*maponly[^"'\s)]*\.(?:png|jpe?g|webp)/i);
  out.mapUrl = m ? m[0] : "";
  return out;
}
if (typeof module !== "undefined") module.exports = { parseMenu };
