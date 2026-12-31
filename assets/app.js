import { downloads, escapeHtml, allTweaks, loadRepo } from './common.js';

const $ = (id) => document.getElementById(id);
let repoUrl = 'https://Billie0x.github.io';
let tweaks = [];

const tint = (t) => (/^#[0-9a-f]{6}$/i.test(t.tint || '') ? t.tint : '#5a5965');

const phone = (t, i, all) =>
  `<a class="phone" href="#${escapeHtml(t.id)}" style="--i: ${i}; --n: ${all.length}"><img src="${escapeHtml(t.phone)}" alt="${escapeHtml(t.name)}" width="824" height="1732" /></a>`;

function card(t) {
  const page = escapeHtml(t.depictionUrl || `./${t.filename}`);
  return `<article class="tweak" id="${escapeHtml(t.id)}" style="--tint: ${tint(t)}">
    ${t.art ? `<a class="tweak-art" href="${page}" tabindex="-1" aria-hidden="true"><img src="${escapeHtml(t.art)}" alt="" width="1578" height="888" loading="lazy" /></a>` : ''}
    <div class="tweak-body">
      <div class="tweak-title">
        ${t.icon ? `<img class="tweak-icon" src="${escapeHtml(t.icon)}" alt="" width="64" height="64" />` : ''}
        <div class="tweak-name"><h3><a href="${page}">${escapeHtml(t.name)}</a></h3><span>${t.soon ? 'Coming soon' : `Version ${escapeHtml(t.version)}`}</span></div>
      </div>
      <p>${escapeHtml(t.summary || t.description)}</p>
      <div class="tweak-end"><a class="btn btn-tint" href="${page}">See ${escapeHtml(t.name)}</a><div class="files">${downloads(t, './')}</div></div>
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

links();
try {
  const repo = await loadRepo('./');
  repoUrl = (repo.baseUrl || repoUrl).replace(/\/+$/, '');
  links();
  $('repo-name').textContent = repo.name;
  $('repo-desc').textContent = repo.description;
  if (repo.support) $('support').href = repo.support;
  if (repo.updatedAt) $('updated-at').textContent = `Updated ${new Date(repo.updatedAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}`;
  tweaks = allTweaks(repo);
  $('fan').innerHTML = tweaks.filter((t) => t.phone).slice(0, 4).map(phone).join('');
  $('search-input').hidden = tweaks.length < 6;
  render();
} catch {
  $('packages').innerHTML = '<p>The tweak list didn\u2019t load. Check your connection and reload the page.</p>';
}
