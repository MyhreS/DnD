import reader from "../journal/reader.css?inline";
import css from "./board.css?inline";
import primitives from "@/styles/primitives.css?inline";

/** The pop-up is a blank document: give it the app's fonts, base URL and realm palette. */
export function dress(doc:Document) {
  doc.title="GM screen · Private";
  doc.documentElement.lang="en";
  const base=doc.createElement("base");
  base.href=window.location.origin+"/";
  const viewport=doc.createElement("meta");
  viewport.name="viewport";
  viewport.content="width=device-width, initial-scale=1";
  const style=doc.createElement("style");
  style.textContent=css+"\n"+primitives+"\n"+reader;
  const fonts=[...document.querySelectorAll<HTMLLinkElement>("link[rel=stylesheet][href*='fonts.googleapis.com']")]
    .map(link=>Object.assign(doc.createElement("link"),{rel:"stylesheet",href:link.href}));
  doc.head.append(base,viewport,...fonts,style);
}
