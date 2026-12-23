// Each quadrant of the original illustrated sheet holds one literary object.
export function illustration(index) {
  const position = (index % 2) * 100 + "% " + Math.floor(index / 2) * 100 + "%";
  return `<span class="drawing" aria-hidden="true" style="background-position:${position}"></span>`;
}
