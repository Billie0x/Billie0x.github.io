import { downloads, escapeHtml, groupTweaks, loadRepo } from './common.js';

const $ = (id) => document.getElementById(id);
let repoUrl = 'https://Billie0x.github.io';
let tweaks = [];

function card(t) {
  const page = t.depictionUrl || `./${t.filename}`;
  return `<article class="tweak">
    ${t.banner ? `<a class="tweak-banner" href="${escapeHtml(page)}" tabindex="-1" aria-hidden="true"><img src="${escapeHtml(t.banner)}" alt="" width="1578" height="888" /></a>` : ''}
    <div class="tweak-body">
      ${t.icon ? `<img class="tweak-icon" src="${escapeHtml(t.icon)}" alt="" width="60" height="60" />` : ''}
      <div class="tweak-name"><h3><a href="${escapeHtml(page)}">${escapeHtml(t.name)}</a></h3><span>Version ${escapeHtml(t.version)}</span></div>
      <p>${escapeHtml(t.summary || t.description)}</p>
      <a class="btn btn-main" href="${escapeHtml(page)}">See ${escapeHtml(t.name)}</a>
      <div class="files">${downloads(t, './')}</div>
    </div>
  </article>`;
}

function render() {
  const q = $('search-input').value.trim().toLowerCase();
  const found = tweaks.filter((t) => `${t.name} ${t.id} ${t.description}`.toLowerCase().includes(q));
  $('packages').innerHTML = found.length
    ? found.map(card).join('')
    : `<p>${tweaks.length ? 'No tweak matches that search. Try a shorter word.' : 'No tweaks here yet.'}</p>`;
}

function links() {
  $('repo-url').textContent = repoUrl;
  $('add-sileo').href = `sileo://source/${repoUrl}`;
  $('add-zebra').href = `zbra://sources/add/${repoUrl}`;
  $('add-installer').href = `installer://add/repo=${repoUrl}`;
  $('add-cydia').href = `cydia://url/https://cydia.saurik.com/api/share#?source=${encodeURIComponent(repoUrl)}`;
}

$('copy-btn').addEventListener('click', async () => {
  const button = $('copy-btn');
  try {
    await navigator.clipboard.writeText(repoUrl);
    button.textContent = 'Copied';
  } catch {
    getSelection().selectAllChildren($('repo-url'));
    button.textContent = 'Selected';
  }
  setTimeout(() => (button.textContent = 'Copy'), 1600);
});
$('search-input').addEventListener('input', render);

// The lamp. Click it, or pull it down and let go.
const lamp = $('lamp');
const root = document.documentElement;
const showState = () => lamp.setAttribute('aria-pressed', String(root.dataset.lights === 'on'));
function toggleLights() {
  root.dataset.lights = root.dataset.lights === 'on' ? 'off' : 'on';
  try { localStorage.setItem('lights', root.dataset.lights); } catch { /* storage is off */ }
  showState();
  lamp.classList.remove('swinging');
  void lamp.offsetWidth; // starts the swing again
  lamp.classList.add('swinging');
}
let startY = null;
let dragged = false;
lamp.addEventListener('pointerdown', (e) => {
  startY = e.clientY;
  dragged = false;
  lamp.setPointerCapture(e.pointerId);
  lamp.classList.add('pulling');
});
lamp.addEventListener('pointermove', (e) => {
  if (startY === null) return;
  const pull = Math.max(0, Math.min(90, (e.clientY - startY) * 0.7));
  if (pull > 6) dragged = true;
  lamp.style.setProperty('--pull', `${pull}px`);
});
function letGo(e) {
  if (startY === null) return;
  const far = e.type === 'pointerup' && e.clientY - startY > 36;
  startY = null;
  lamp.classList.remove('pulling');
  lamp.style.setProperty('--pull', '0px');
  if (dragged && far) toggleLights();
}
lamp.addEventListener('pointerup', letGo);
lamp.addEventListener('pointercancel', letGo);
lamp.addEventListener('click', () => {
  if (!dragged) toggleLights();
  dragged = false;
});
showState();

links();
try {
  const repo = await loadRepo('./');
  repoUrl = (repo.baseUrl || repoUrl).replace(/\/+$/, '');
  links();
  $('repo-name').textContent = repo.name;
  $('repo-desc').textContent = repo.description;
  if (repo.support) $('support').href = repo.support;
  if (repo.updatedAt) $('updated-at').textContent = `Updated ${new Date(repo.updatedAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}`;
  tweaks = groupTweaks(repo.packages);
  $('search-input').hidden = tweaks.length < 6;
  render();
} catch {
  $('packages').innerHTML = '<p>The tweak list didn\u2019t load. Check your connection and reload the page.</p>';
}
