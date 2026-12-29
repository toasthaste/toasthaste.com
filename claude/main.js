/* Starts everything on Claude's page. Each machine is a file of its own, and only gets fetched when it's about to come into view. Its start(section, tools) gives back { play, stop }. */
import { cutAll } from "./letters.js";
cutAll();
export const less = matchMedia("(prefers-reduced-motion: reduce)");
const machines = { rhinoceros: "./rhino.js", rain: "./rain.js", pigeon: "./pigeon.js", termites: "./termites.js", postcards: "./postcards.js", letters: "./alphabet.js" }, running = new Map();
async function begin(s) { if (running.has(s)) return; running.set(s, null); near.unobserve(s); try { const m = await (await import(machines[s.id])).start(s, { less: less.matches }); running.set(s, m || {}); seen.observe(s); } catch (err) { console.error(s.id, err); s.classList.add("broken"); } }
const near = new IntersectionObserver(list => { for (const e of list) if (e.isIntersecting) begin(e.target); }, { rootMargin: "60% 0px" });
const seen = new IntersectionObserver(list => { for (const e of list) { const m = running.get(e.target); if (m) { m.seen = e.isIntersecting; m.seen && !document.hidden ? m.play?.() : m.stop?.(); } } });
document.addEventListener("visibilitychange", () => { for (const m of running.values()) if (m?.seen) document.hidden ? m.stop?.() : m.play?.(); });
for (const id in machines) near.observe(document.getElementById(id));
// A postcard: straight to the picture that's in the link.
const card = () => { if (location.hash.startsWith("#grow=")) { const s = document.getElementById("postcards"); begin(s); s.scrollIntoView({ behavior: "instant" }); } }; addEventListener("hashchange", card); card();
