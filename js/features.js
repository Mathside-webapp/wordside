// Small, responsive illustrations for the four classroom tools.
const drawings = [
  `<path fill="#9f7ad3" d="M24 40l60 11 56-13-5 50-51 12-54-11z"/>
<path fill="#fff9e9" d="M80 94q-15-12-46-11l-5-51q30-3 51 12 19-15 51-12l-5 51q-31-1-46 11Z"/>
<path d="M80 44v50M40 45q18-1 30 6m-28 4q18-1 28 5m-27 5q16-1 26 5m21-18q12-7 29-7M90 61q10-6 28-6M90 71q11-6 24-6"/>
<path fill="#d2a1eb" d="M99 35v35l6-6 6 4V33Z"/>
<path fill="#fff9e9" d="M61 36Q48 25 49 16q16 3 12 20Z"/>`,
  `<path fill="#fffcf4" d="M32 79l70-11 28 19-69 15Z"/>
<path d="M56 85l41-7M63 92l17-3"/>
<path fill="#dd877b" d="M44 64q-18 7-11 27 15 6 35-2 4-18-9-25z"/>
<rect x="39" y="57" width="24" height="9" rx="3" fill="#f6bc65"/>
<path fill="#ffbfb0" d="M55 61Q67 15 130 10l-12 21-18 9 11 1Q95 62 55 61Z"/>
<path d="M49 71q21-34 67-54M73 47l4-12M83 40l14-1M44 75q-5 3-3 8"/>`,
  `<g transform="rotate(-9 80 60)"><rect x="43" y="15" width="72" height="86" rx="8" fill="#84b7aa"/>
<rect x="50" y="23" width="58" height="71" rx="3" fill="#fffdf5"/>
<rect x="65" y="11" width="28" height="15" rx="5" fill="#f5c27d"/>
<path d="M59 39l4 4 7-8m-11 21 4 4 7-8m-11 21 4 4 7-8M78 40h20M78 57h20M78 74h14"/></g>
<path fill="#ffd280" d="M101 86l4-17 28-32 9 8-28 33Z"/><path d="M105 69l9 9M127 44l9 8"/>`,
  `<path fill="#b2c7ec" d="M58 64q0-30 41-30t41 30q0 14-12 22l4 16-20-9Q58 98 58 64Z"/>
<path fill="#e4d5ff" d="M20 45q0-31 43-31 42 0 42 31T52 75L30 86l4-17Q20 61 20 45Z"/>
<path fill="#fffbec" d="M62 59Q39 43 49 35q7-6 13 2 9-9 15-1 7 8-15 23Z"/>
<path d="M110 56h15M108 66h15M98 76h18"/>`,
];
export function illustration(i) {
  return `<svg aria-hidden="true" class="drawing" viewBox="0 0 160 112">
 <ellipse cx="80" cy="99" rx="57" ry="5" fill="currentColor" opacity=".11"/>
 <g fill="#E6AE54"><path d="M21 15l2 7 7 2-7 2-2 7-2-7-7-2 7-2zM142 72l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/><circle cx="35" cy="11" r="2"/><circle cx="123" cy="95" r="2"/></g>
 <g stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" fill="none">${drawings[i]}</g></svg>`;
}
