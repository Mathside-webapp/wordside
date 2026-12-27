import {shuffleArray} from "./assessment.js?v=21";
const normalize=value=>String(value??"").trim().toLowerCase();
// Preserve incompatible legacy questions and their original keys.
export function authorChoices(question,keys){
 const choices=[...(question.choices||[])],accepted=Array.isArray(keys)?keys:[];
 const at=choices.findIndex(v=>normalize(v)===normalize(accepted[0]));
 if(choices.length!==4||accepted.length!==1||at<0)return null;
 return [...choices.filter((_,i)=>i!==at),choices[at]];
}
export function fixedChoicePayload(values,previous=null,previousKeys=[]){
 const choices=values.map(v=>String(v).trim());
 if(choices.length!==4||choices.some(v=>!v||v.length>400)||new Set(choices.map(normalize)).size!==4)throw Error("Enter four distinct answer choices (A–D).");
 const accepted=[choices[3]];
 const unchanged=previous?.choice_shuffle&&previous.choices?.length===4&&choices.every(c=>previous.choices.includes(c))&&previousKeys.length===1&&normalize(previousKeys[0])===normalize(accepted[0]);
 return {choices:unchanged?[...previous.choices]:shuffleArray(choices,crypto.randomUUID()),accepted,choice_shuffle:true};
}
export function collectRubric(rows){
 const rubric=[];
 for(const row of rows){
  const text=String(row.text??"").trim(),raw=String(row.points??"").trim();
  if(!text&&!raw)continue;
  const points=Number(raw);
  if(!text||!raw||!Number.isInteger(points)||points<1||points>1000||text.length>5000)throw Error("Complete each rubric criterion with a name and whole-number points.");
  rubric.push({text,points});
 }
 if(JSON.stringify(rubric).length>=10000)throw Error("Please shorten the rubric criteria.");
 return rubric;
}
