export const escapeHtml = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Only addresses that are safe to put in a link or picture.
export const safeUrl = (url) => (/^(https?:|sileo:|zbra:|mailto:|\.{0,2}\/|assets\/|debs\/)/i.test(url || '') ? url : '#');

export const formatSize = (bytes) =>
  bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export async function loadRepo(base) {
  const res = await fetch(`${base}repo.json`, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`repo.json: ${res.status}`);
  return res.json();
}

// One entry per tweak, with its newest file for each jailbreak. The tweaks named in repo.config.json
// come first and in that order; one that has no .deb yet is marked as coming soon.
export function allTweaks(repo) {
  const newer = (a, b) => a.localeCompare(b, undefined, { numeric: true }) > 0;
  const tweaks = new Map((repo?.tweaks || []).map((t) => [t.id, { ...t, soon: true, files: {} }]));
  for (const p of repo?.packages || []) {
    const t = tweaks.get(p.id) || { files: {} };
    if (!t.version || newer(p.version, t.version)) Object.assign(t, p, { soon: false });
    const old = t.files[p.architectureLabel];
    if (!old || newer(p.version, old.version)) t.files[p.architectureLabel] = p;
    tweaks.set(p.id, t);
  }
  return [...tweaks.values()];
}
export const downloads = (tweak, base) =>
  ['Rootless', 'RootHide', 'Rootful', 'All']
    .filter((label) => tweak.files[label])
    .map((label) => {
      const f = tweak.files[label];
      return `<a class="file" href="${escapeHtml(base + f.filename)}" download>${label} .deb <small>${formatSize(f.size)}</small></a>`;
    })
    .join('');
