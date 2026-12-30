import delve from "../delves/delve.css?inline";
import reader from "../journal/reader.css?inline";
import css from "./board.css?inline";
import primitives from "@/styles/primitives.css?inline";

/** Give the DM screen page the app's fonts and realm palette. Safe to repeat:
 *  whatever an earlier desk (a reload, another campaign) added goes first. */
export function dress(doc:Document) {
  doc.title="GM screen · Private";
  for (const node of doc.head.querySelectorAll("[data-desk]")) node.remove();
  const style=doc.createElement("style");
  style.textContent=css+"\n"+primitives+"\n"+reader+"\n"+delve;
  const fonts=[...document.querySelectorAll<HTMLLinkElement>("link[rel=stylesheet][href*='fonts.googleapis.com']")]
    .map(link=>Object.assign(doc.createElement("link"),{rel:"stylesheet",href:link.href}));
  for (const node of [...fonts,style]) node.dataset.desk="";
  doc.head.append(...fonts,style);
}
