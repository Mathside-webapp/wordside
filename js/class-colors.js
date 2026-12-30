// Class colors follow the section name, never its position or selected cover.
// Element hues are design inspirations, not claims of measured physical color.
const approved = {
  einsteinium: ['#F7FAFC','#C1CBD5','#8C9EAF','#40566C','#778C9D'],
  cobalt: ['#E8F1FF','#91B8EE','#6591CA','#194B98','#4B83D0'],
  argon: ['#F5EEFF','#C5ADEE','#A28ACB','#593D94','#9370D0'],
  francium: ['#FFF6DF','#EAC180','#C59B5A','#85501B','#C18B3B'],
};
const hues = new Map();
const groups = [
  [142,58,'beryl emerald green jade malachite peridot forest lime mint'],
  [346,67,'ruby garnet rose red crimson scarlet burgundy dahlia rosewood'],
  [220,67,'sapphire blue azure navy denim cerulean lapis indigo'],
  [270,55,'amethyst lavender violet purple lilac orchid mauve'],
  [22,62,'copper terracotta bronze rust peach orange coral neon'],
  [42,72,'gold golden yellow honey topaz citrine amber sunflower sulfur sulphur'],
  [210,15,'titanium silver gray grey slate platinum pearl zinc tin aluminum aluminium iron nickel chromium'],
  [187,48,'teal aqua turquoise aquamarine cyan'],
  [330,57,'pink magenta fuchsia blush rhodonite'],
  [30,25,'brown beige cream ivory sand tan chocolate'],
  [215,12,'black white charcoal neutral'],
  [185,35,'hydrogen helium nitrogen oxygen fluorine chlorine bromine iodine krypton xenon radon oganesson'],
  [40,55,'lithium sodium potassium rubidium cesium caesium beryllium magnesium calcium strontium barium radium'],
  [205,27,'scandium vanadium manganese technetium ruthenium rhodium palladium cadmium yttrium zirconium niobium molybdenum hafnium tantalum tungsten rhenium osmium iridium mercury'],
  [225,30,'boron carbon silicon germanium arsenic antimony tellurium selenium polonium astatine phosphorus phosphorous'],
  [195,28,'gallium indium thallium lead bismuth nihonium flerovium moscovium livermorium tennessine'],
  [220,25,'lanthanum cerium praseodymium neodymium promethium samarium europium gadolinium terbium dysprosium holmium erbium thulium ytterbium lutetium actinium thorium protactinium uranium neptunium plutonium americium curium berkelium californium fermium mendelevium nobelium lawrencium rutherfordium dubnium seaborgium bohrium hassium meitnerium darmstadtium roentgenium copernicium'],
];
for (const [h,s,words] of groups) for (const word of words.split(' ')) hues.set(word,[h,s]);
const knownKeys = ['top','bottom','edge','dark','light'];
function normalize(name){
  return String(name ?? '').normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').trim();
}
function hash(text){
  let n=2166136261;
  for(const char of text){n^=char.codePointAt(0);n=Math.imul(n,16777619)}
  return n>>>0;
}
export function classPalette(name){
  const text=normalize(name), tokens=text.match(/[a-z]+/g)||[];
  const keys=[text,...tokens];
  const special=keys.find(key=>Object.hasOwn(approved,key));
  if(special)return Object.fromEntries(knownKeys.map((key,i)=>[key,approved[special][i]]));
  const match=keys.find(key=>hues.has(key));
  const n=hash(text||'classroom');
  const [base,s]=match?hues.get(match):[n%360,50+n%15];
  // Subtle variation for element families; identical names always get identical hues.
  const h=match?(base+(hash(match)%13)-6+360)%360:base;
  const color=(sat,lum)=>`hsl(${h} ${sat}% ${lum}%)`;
  return {top:color(Math.round(s*.55),97),bottom:color(s,80),
    edge:color(Math.round(s*.65),62),dark:color(Math.max(20,Math.round(s*.78)),30),
    light:color(Math.max(22,Math.round(s*.82)),51)};
}
export function classColorStyle(name){
  const palette=classPalette(name);
  return knownKeys.map(key=>`--room-${key}:${palette[key]}`).join(';');
}
export function setClassColor(element,name){
  if(!element)return;
  if(name==null||!String(name).trim()){
    element.removeAttribute('data-class-color');
    knownKeys.forEach(key=>element.style.removeProperty('--room-'+key));
    return;
  }
  element.setAttribute('data-class-color','');
  const palette=classPalette(name);
  knownKeys.forEach(key=>element.style.setProperty('--room-'+key,palette[key]));
}
