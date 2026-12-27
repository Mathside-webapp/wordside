// Mathside-compatible readable credentials; only the private Auth service uses this module.
const ALPHABET="ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
export function temporaryPassword(){
 const cutoff=256-(256%ALPHABET.length);
 for(;;){
  let value="";
  while(value.length<16){
   for(const byte of crypto.getRandomValues(new Uint8Array(32))){
    if(byte<cutoff)value+=ALPHABET[byte%ALPHABET.length];
    if(value.length===16)break;
   }
  }
  if(/[A-Z]/.test(value)&&/[a-z]/.test(value)&&/[2-9]/.test(value))return value;
 }
}
export function usernameBase(grade,name){
 const slug=String(name).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,".").replace(/^\.+|\.+$/g,"").slice(0,22).replace(/\.+$/,"")||"student";
 return "g"+grade+"."+slug;
}
export async function createStudentIdentity(admin,grade,name,password){
 const base=usernameBase(grade,name);
 for(let i=1;i<=100;i++){
  const username=base+(i===1?"":i);
  const response=await admin.createUser({email:username+"@student.wordside.invalid",password,email_confirm:true});
  if(!response.error||!["email_exists","user_already_exists"].includes(response.error.code))return response;
 }
 return {data:{user:null},error:{code:"username_exhausted"}};
}
