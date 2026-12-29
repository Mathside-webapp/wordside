// Decorative layers only. Keep controls and their labels in the original DOM.
function icon(index) {
  const node = document.createElement('i');
  node.className = 'clay-icon';
  node.setAttribute('aria-hidden', 'true');
  node.style.backgroundPosition = (index % 4 * 100 / 3) + '% ' + [3.4,36.7,70,100][index >> 2] + '%';
  return node;
}

export function decorateTeacher(root, index) {
  if (!root || index < 0) return;
  const heading = root.querySelector('.mast strong');
  if (!heading.querySelector('.clay-icon')) {
    heading.prepend(icon(index));
    root.querySelector('.word-bell svg')?.replaceWith(icon(10));
    root.querySelectorAll('aside .navitem').forEach((item, i) => {
      if (i < 10) item.querySelector('svg')?.replaceWith(icon(i));
    });
  }
  const banner = root.querySelector('.welcome,.chapter-head');
  if (banner && !banner.querySelector('.clay-banner')) {
    const art = document.createElement('span');
    art.className = 'clay-banner';
    if(index===3) art.classList.add('theatre');
    if(index===2) art.classList.add('writer');
    art.setAttribute('aria-hidden','true');
    art.style.backgroundImage = 'url(./assets/clay/' + (index < 6 ? 'stories' : 'studio') + '.webp)';
    art.style.backgroundPosition = (index % 2 * 100) + '% ' + (Math.floor(index % 6 / 2) * 50) + '%';
    banner.append(art);
  }
  root.querySelectorAll('.counts .drawing').forEach((el, i) => {
    const image = new Image();
    image.src = './assets/sky/card' + i + '.webp';
    image.alt = '';
    el.replaceWith(image);
  });
  const types = {book:12,'book-open':12,user:9,users:1,mail:11,calendar:13,'calendar-days':13,
    lock:15,edit:2,archive:8,folder:7,check:3,chat:14,inbox:4,'file-text':3,'message-square':14,
    'circle-user-round':9,'notebook-pen':2,bell:10,school:1,target:6,key:15};
  root.querySelectorAll('.chapter-symbol svg,.account-detail-icon svg,.account-action-icon svg,.assessment-top svg,.shelves h2 svg,.shelves h3 svg,.today svg').forEach(el => {
    const key = el.querySelector('use')?.getAttribute('href')?.slice(3);
    if (el.closest('button.tool, .btn')) return;
    if (Object.hasOwn(types,key)) el.replaceWith(icon(types[key]));
    else if (el.closest('.chapter-symbol,.assessment-top')) el.replaceWith(icon(index));
  });
}
