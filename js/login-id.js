// Accept the identifier exactly as entered, apart from common LRN separators.
export function signInTarget(value){
 const name=String(value??"").trim(),digits=name.replace(/[\s-]/g,"");
 if(/^\d{12}$/.test(digits))return {lrn:digits,role:"student"};
 if(/^[\d\s-]+$/.test(name))throw Error("Enter a complete 12-digit LRN.");
 return {email:name.includes("@")?name:name+"@student.wordside.invalid",role:name.toLowerCase().endsWith("@student.wordside.invalid")||!name.includes("@")?"student":"teacher"};
}
