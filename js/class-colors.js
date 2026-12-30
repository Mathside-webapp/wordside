// Every cover has the exact palette approved in the theme design preview.
// The stored theme key determines the classroom color, independent of its name.
const palettes = {
  Library:  ['#F4FBE8','#BBD79B','#3F6629','#759B48'],
  Window:   ['#FFF2EE','#F2B3AA','#9C4748','#CF7775'],
  Journal:  ['#FFF5E8','#E7C0A0','#8A5134','#BD8761'],
  Lavender: ['#F7EEFF','#D5BBED','#644091','#9671C1'],
  Quill:    ['#EDF0FF','#AFAFDF','#464C90','#777CC3'],
  Stories:  ['#E3F8ED','#9AC9B1','#2C6651','#639E81'],
  Autumn:   ['#FFF1DA','#EFB578','#94521C','#C88B41'],
  Sky:      ['#E3F8FF','#90D7F0','#236985','#4D9FBB'],
  Royal:    ['#EDF4FF','#A4BAE5','#31598F','#628AC8'],
  Sunrise:  ['#FFF9D8','#F8D471','#886118','#B99739'],
};
const knownKeys=['top','bottom','edge','dark','light'];
export const classThemes=Object.keys(palettes);
export function classCover(theme){
  return Object.hasOwn(palettes,theme)?theme:'Library';
}
export function classPalette(theme){
  const [top,bottom,dark,light]=palettes[classCover(theme)];
  return {top,bottom,edge:`color-mix(in srgb,${bottom} 78%,#334f72)`,dark,light};
}
export function classColorStyle(theme){
  const palette=classPalette(theme);
  return knownKeys.map(key=>`--room-${key}:${palette[key]}`).join(';');
}
export function coverColorStyle(theme){
  const {top,bottom}=classPalette(theme);
  return `--cover-top:${top};--cover-bottom:${bottom}`;
}
export function setClassColor(element,room){
  if(!element)return;
  // Non-class dialogs clear their palette rather than inheriting the last classroom.
  if(!room){
    element.removeAttribute('data-class-color');
    knownKeys.forEach(key=>element.style.removeProperty('--room-'+key));
    return;
  }
  element.setAttribute('data-class-color','');
  const palette=classPalette(room.theme);
  knownKeys.forEach(key=>element.style.setProperty('--room-'+key,palette[key]));
}
