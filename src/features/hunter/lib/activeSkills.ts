// Keep legacy sheet fields readable. Only present current options for play.
import { SKILLS as all, SHEET_SKILL_FIELD } from "@/data/skills";
import { CLASSES as classes } from "@/data/classes";
import { BACKGROUNDS as backgrounds } from "@/data/backgrounds";
export { SHEET_SKILL_FIELD, skillAbility } from "@/data/skills";
export { isZealot, levelFeatureDetails, levelFeatureNames } from "@/data/classes";
export const retired = (name:string) => ["skAnimal","skMedicine"].includes(SHEET_SKILL_FIELD[name]);
export const SKILLS = all.filter(skill=>!retired(skill.name));
const blood = all.find(s=>SHEET_SKILL_FIELD[s.name]==="skBlood")!.name;
const investigation = all.find(s=>SHEET_SKILL_FIELD[s.name]==="skInvestigation")!.name;
export const CLASSES = classes.map(c=>{
  const {options}=c.skillChoices;
  const current=options.flatMap(name=>SHEET_SKILL_FIELD[name]==="skMedicine"
    ? [options.includes(blood)?investigation:blood] : retired(name)?[]:[name]);
  return {...c,skillChoices:{...c.skillChoices,options:[...new Set(current)]}};
});
export const getClass=(id?:string|null)=>CLASSES.find(c=>c.id===id);
export const BACKGROUNDS = backgrounds.map(b=>({...b,skills:b.skills.map(s=>retired(s)?blood:s)}));
