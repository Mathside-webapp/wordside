// Inline vector scenes inherit the duration of each real network operation.
const twinkles=Array.from({length:48},(_,i)=>'<i style="left:'+(3+(i*39)%94)+'%;top:'+(2+(i*37)%96)+'%;--lag:-'+(i%10)*.47+'s;--size:'+(i%4===0?12:6)+'px"></i>').join("");
export const nightSky=`<div class="night-sky" aria-hidden="true">${twinkles}<b class="meteor"></b><b class="meteor second"></b>
<svg class="night-rider" viewBox="0 0 136 88" fill="#080611">
<circle cx="68" cy="41" r="33" fill="#ffd690" opacity=".55"/>
<path d="M3 75Q12 60 27 60L119 38Q124 37 124 40L32 65Q22 77 3 80L11 74 4 77 13 69Z"/>
<path d="M21 65Q42 55 47 42Q25 52 10 40Q28 44 38 36L61 28 72 37 81 43 95 41 97 45 79 48 69 44 69 49 86 51 90 66 98 65 88 72 80 56 71 56 77 66 75 78 81 81 70 81 71 68 63 59Q50 61 45 68L43 63 30 67Z"/>
<path d="M55 25Q53 39 33 32L47 30 42 28 59 21M58 20Q74 11 73 24L77 27 72 28Q72 35 64 33L57 29Z"/>
<path d="M35 26Q48 20 53 19L55 8 43 7Q55 1 63 7L71 18 86 20Q65 29 35 26Z"/>
</svg></div>`;

const scroll=`<path d="M46 37Q46 27 57 27H185Q201 27 196 45H70L68 124H47Z" fill="#cc854c"/>
<path d="M55 28H184Q172 31 172 48V120Q171 135 158 135H42Q53 130 53 118V39Q53 31 55 28Z" fill="url(#paper)" stroke="#b77b47" stroke-width="1.5"/>
<path d="M65 40V115M160 40V115" stroke="#e4b979" stroke-dasharray="2 4"/>
<path d="M40 137Q29 134 32 119H146Q143 134 157 137Z" fill="#eab474" stroke="#b37347" stroke-width="1.4"/>
<path d="M35 123H141M63 32H169" stroke="#ffedbb" stroke-width="4"/>
<path d="M72 52H151M72 76H151M72 100H151" stroke="#dba566" stroke-width="1" opacity=".55"/>
<path class="ink-line" pathLength="100" d="M74 49q10-16 6-5t11-2q-6 15 13-1t2 4q11 6 20-5t1 4q6 5 21 0M74 73q9-16 9-5t13-2q-6 13 10 0t3 3q14 4 19-6t1 5q7 5 19-1M74 97q8-16 8-5t14-3q-6 14 13 0t0 4q9 5 20-6t0 5q6 5 19-1" fill="none" stroke="#623a83" stroke-width="2.8" stroke-linecap="round"/>`;
const pen=`<g class="scroll-tool"><path d="M0 0Q11-64 64-76Q72-64 53-41L41-38 51-37Q42-21 26-18L21-12 8-8Z" fill="url(#plume)" stroke="#58328a"/>
<path d="M1-2Q26-41 59-71M18-27 19-39M30-42 47-49" fill="none" stroke="#fff0ca" stroke-width="2"/>
<path d="M0 0 4-15 13-9Z" fill="#d9983b" stroke="#825222"/></g>`;
const rubber=`<g class="scroll-tool"><g transform="rotate(32)"><rect x="-12" y="-36" width="26" height="40" rx="6" fill="#dc749a" stroke="#994366" stroke-width="2"/><path d="M-11-26H13V-9H-11Z" fill="#75478f"/><path d="M-9-23H11M-9-12H11" stroke="#ffc875" stroke-width="2"/><path d="M-8-30H9" stroke="#ffc0d7" stroke-width="3"/></g><g fill="#c48757" class="crumbs"><circle cx="-15" cy="6" r="2"/><circle cx="-21" cy="-4" r="1.5"/><circle cx="-13" cy="11" r="1"/></g></g>`;
const post=`<path d="M171 85H188V141H171Z" fill="#a86643"/><path d="M176 91V138" stroke="#eabe81" stroke-width="4"/>
<path d="M131 91V62Q131 36 154 36H195Q220 36 220 63V91Z" fill="url(#plume)" stroke="#553774" stroke-width="2"/>
<path d="M132 89V61Q132 41 152 41T173 61V89Z" fill="#26193e" stroke="#ffdc90" stroke-width="4"/>
<path d="M187 58V18H209V32H187" stroke="#a44160" fill="#e6607a" stroke-width="4"/>
<circle cx="187" cy="58" r="5" fill="#ffe28a"/>
<g class="post-bird">
<path d="M-15 2-47-6-33 6-48 13-9 11" fill="#7543ad"/>
<path d="M-28-2Q-7 3 1-9Q11-26 23-13Q35-1 14 10Q-5 24-28-2Z" fill="url(#plume)" stroke="#4d3173"/>
<path d="M-17 8Q3 10 14 2L20 6Q5 21-17 8" fill="#ffe9b2"/>
<path class="post-wing" d="M1 3Q-4-28-40-33Q-39-26-30-20L-38-21Q-29-7-15-4L-23-4Q-16 5 1 3Z" fill="#b98dec" stroke="#6c4092" stroke-width="1.5"/>
<circle cx="15" cy="-9" r="3" fill="#291c44"/><circle cx="16" cy="-10" r="1" fill="white"/>
<path d="M24-9 34-5 24-1Z" fill="#e8a535"/>
<g transform="translate(27 -5) rotate(12)"><rect width="23" height="15" rx="2" fill="#fff3c6" stroke="#b97d39"/><path d="M0 1 12 9 23 1" stroke="#ca8951" fill="none"/><circle cx="12" cy="9" r="2.6" fill="#b84871"/></g></g>
<path d="M130 92H220" stroke="#e1a652" stroke-width="6" stroke-linecap="round"/>`;
export function actionArt(action){
 const kind=["teacher","answer","schedule","post"].includes(action)?"send":["assign","performance","grade"].includes(action)?"write":["remove","deleteClass","deleteTask","deleteAccount"].includes(action)?"erase":"";
 if(!kind)return "";
 return `<svg class="magic-action ${kind}" viewBox="0 0 240 158" aria-hidden="true">
 <defs><linearGradient id="paper" x2="0" y2="1"><stop stop-color="#f4c688"/><stop offset=".24" stop-color="#ffefc8"/><stop offset="1" stop-color="#ffdf9e"/></linearGradient><linearGradient id="plume" x2="1" y2="1"><stop stop-color="#cba8fb"/><stop offset=".6" stop-color="#8658b1"/><stop offset="1" stop-color="#483282"/></linearGradient></defs>
 <ellipse cx="125" cy="142" rx="86" ry="6" fill="#8754ad" opacity=".14"/>
 ${kind==="send"?post:scroll+(kind==="write"?pen:rubber)}
 <path class="spark" fill="#da9743" d="M28 17 31 26 40 29 31 32 28 41 25 32 16 29 25 26ZM204 105 206 112 213 114 206 116 204 123 202 116 195 114 202 112ZM119 7 121 12 126 14 121 16 119 21 117 16 112 14 117 12Z"/></svg>`;
}