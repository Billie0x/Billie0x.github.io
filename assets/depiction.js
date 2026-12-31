import { allTweaks, downloads, escapeHtml, loadRepo, safeUrl } from './common.js';

// Draws the same depiction.json that Sileo uses.
const base = '../../';
const root = document.getElementById('depiction');
const id = (new URLSearchParams(location.search).get('p') || '').replace(/[^a-zA-Z0-9.+-]/g, '');

const inline = (s) =>
  escapeHtml(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '<code>$1</code>');
const markdown = (text) =>
  text.split(/\n{2,}/).map((block) => {
    const lines = block.split('\n');
    return lines.every((l) => l.startsWith('- '))
      ? `<ul>${lines.map((l) => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`
      : `<p${/^\*\*[^*]+\*\*$/.test(block) ? ' class="headline"' : ''}>${lines.map(inline).join('<br />')}</p>`;
  }).join('');

// Pictures come from this copy of the site, so a local preview shows local files.
const picture = (url, site) => escapeHtml(safeUrl(site && url?.startsWith(`${site}/`) ? base + url.slice(site.length + 1) : url));

function view(v, site) {
  switch (v.class) {
    case 'DepictionHeaderView':
    case 'DepictionSubheaderView':
      return `<h2>${escapeHtml(v.title)}</h2>`;
    case 'DepictionMarkdownView':
      return `<div class="text">${markdown(v.markdown || '')}</div>`;
    case 'DepictionTableTextView':
      return `<div class="row"><span>${escapeHtml(v.title)}</span><span>${escapeHtml(v.text)}</span></div>`;
    case 'DepictionTableButtonView':
      return `<a class="row row-link" href="${escapeHtml(safeUrl(v.action))}" target="_blank" rel="noopener">${escapeHtml(v.title)}</a>`;
    case 'DepictionImageView':
      return `<img class="wide" src="${picture(v.URL, site)}" alt="" />`;
    case 'DepictionScreenshotsView':
      return `<div class="shots" tabindex="0" role="group" aria-label="Pictures">${(v.screenshots || []).map((s) => `<img src="${picture(s.url, site)}" alt="${escapeHtml(s.accessibilityText)}" width="640" height="1280" />`).join('')}</div>`;
    default:
      return '';
  }
}

try {
  if (!id) throw new Error('no package');
  const [repo, res] = await Promise.all([
    loadRepo(base).catch(() => null),
    fetch(`../native/${id}/depiction.json`, { cache: 'no-cache' }),
  ]);
  if (!res.ok) throw new Error('no depiction');
  const data = await res.json();
  const site = repo?.baseUrl;
  const tweak = allTweaks(repo).find((t) => t.id === id);
  const tabs = data.tabs || [{ tabname: 'Details', views: data.views || [] }];
  if (/^#[0-9a-f]{6}$/i.test(data.tintColor || '')) root.style.setProperty('--tint', data.tintColor);
  document.title = tweak ? `${tweak.name} - Billie's Repo` : id;

  root.innerHTML = `
    ${data.headerImage ? `<img class="wide" src="${picture(data.headerImage, site)}" alt="" width="1578" height="888" />` : ''}
    <header class="about">
      ${tweak?.icon ? `<img class="tweak-icon" src="${escapeHtml(base + tweak.icon)}" alt="" width="72" height="72" />` : ''}
      <div class="tweak-name"><h1>${escapeHtml(tweak?.name || id)}</h1>${tweak ? `<span>${tweak.soon ? 'Coming soon' : `Version ${escapeHtml(tweak.version)}`}</span>` : ''}</div>
      ${tweak?.soon ? '' : `<a class="btn btn-sileo" href="sileo://package/${escapeHtml(id)}">Open in Sileo</a>`}
    </header>
    ${tweak ? `<div class="files">${downloads(tweak, base)}</div>` : ''}
    <div class="tabs" role="tablist" ${tabs.length < 2 ? 'hidden' : ''}>${tabs.map((t, i) => `<button type="button" role="tab" id="tab-${i}" aria-controls="panel-${i}" aria-selected="${i === 0}" tabindex="${i ? -1 : 0}">${escapeHtml(t.tabname)}</button>`).join('')}</div>
    ${tabs.map((t, i) => `<section role="tabpanel" id="panel-${i}" aria-labelledby="tab-${i}" ${i ? 'hidden' : ''}>${(t.views || []).map((v) => view(v, site)).join('')}</section>`).join('')}`;

  const buttons = [...root.querySelectorAll('[role=tab]')];
  const select = (n) => buttons.forEach((b, i) => {
    b.setAttribute('aria-selected', String(i === n));
    b.tabIndex = i === n ? 0 : -1;
    document.getElementById(`panel-${i}`).hidden = i !== n;
  });
  buttons.forEach((b, i) => {
    b.addEventListener('click', () => select(i));
    b.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      const n = (i + step + buttons.length) % buttons.length;
      select(n);
      buttons[n].focus();
    });
  });
} catch {
  root.innerHTML = '<h1>This tweak isn\u2019t here</h1><p>It may have moved. See <a href="../../index.html">all tweaks</a>.</p>';
}
