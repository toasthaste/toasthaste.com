/* The stumble page: a bar on top, a project underneath.
   The part of the address after # says which project is showing, so it can be shared.
   No # means "surprise me". */

import { projects } from "./content.js";

const copies = projects.filter(p => !p.link);
const $ = id => document.getElementById(id);

// Deal projects like a shuffled deck, so nothing repeats until everything has come up.
let deck = [];
function pickNext(currentId) {
  deck = deck.filter(p => p.id !== currentId);
  if (!deck.length) {
    deck = copies.filter(p => p.id !== currentId);
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
  }
  return deck.pop() || copies[0];
}

const idInAddress = () => decodeURIComponent(location.hash.slice(1));

function show() {
  const p = copies.find(c => c.id === idInAddress());
  if (!p) {
    // No project named, or one that isn't here any more: pick one. replace() keeps the Back button working.
    if (copies.length) location.replace("#" + pickNext(null).id);
    return;
  }
  deck = deck.filter(d => d.id !== p.id);
  const page = "projects/" + p.id + "/index.html";
  document.title = p.title + " - toasthaste.com";
  $("title").textContent = p.title;
  $("by").textContent = p.by ? "by " + p.by : "";
  $("full").href = page;

  // A new frame each time, instead of reusing one, so Back goes to the last project.
  const frame = document.createElement("iframe");
  frame.title = p.title;
  frame.src = page;
  frame.addEventListener("load", () => frame.focus());   // so keyboard controls work right away
  $("stage").replaceChildren(frame);
}

$("next").addEventListener("click", () => { location.hash = pickNext(idInAddress()).id; });
addEventListener("hashchange", show);
show();
