import type { KeyboardEvent } from "react";

export function browse(e:KeyboardEvent<HTMLButtonElement>){
  if(e.altKey||e.ctrlKey||e.shiftKey||e.metaKey)return;
  const row=e.currentTarget;
  const target=e.key==="ArrowUp"||e.key==="ArrowLeft"?row.previousElementSibling:
    e.key==="ArrowDown"||e.key==="ArrowRight"?row.nextElementSibling:null;
  if(target instanceof HTMLButtonElement){
    e.preventDefault();
    target.focus();
    target.click();
  }
}
