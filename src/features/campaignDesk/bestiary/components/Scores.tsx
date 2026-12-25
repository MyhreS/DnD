import type { profile } from "../lib/profile";
export function Scores({sheet}:{sheet:ReturnType<typeof profile>}) {
  if(!sheet.abilities?.length)return null;
  return <dl className="beast-scores">{sheet.abilities.map(({key,score,mod,save})=>
    <div key={key}><dt>{key}</dt><dd>{score}<span>MOD / SAV</span>{mod} / <b>{save}</b></dd></div>
  )}</dl>;
}
