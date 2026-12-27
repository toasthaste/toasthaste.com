/* Loads content.json, which holds all the wording and the project list, and fills in the page.
   data-text="home.heading" puts in plain text. data-html="home.intro" allows links, bold and so on.
   Anything left blank is hidden. Anything content.json doesn't mention stays as it is in the page. */

const response = await fetch("content.json", { cache: "no-cache" });   // so edits show up right away
if (!response.ok) throw new Error("Couldn't load content.json (" + response.status + ")");
export const content = await response.json();
export const projects = content.projects || [];

const lookUp = path => path.split(".").reduce((o, key) => o?.[key], content);

for (const el of document.querySelectorAll("[data-text]")) {
  el.textContent = lookUp(el.dataset.text) ?? el.textContent;
  el.hidden = !el.textContent;
}
for (const el of document.querySelectorAll("[data-html]")) {
  el.innerHTML = lookUp(el.dataset.html) ?? el.innerHTML;
  el.hidden = !el.textContent.trim() && !el.querySelector("img");
}
