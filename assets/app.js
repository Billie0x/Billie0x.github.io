(async () => {
  const repoUrlEl = document.getElementById('repo-url');
  const copyBtn = document.getElementById('copy-btn');
  const grid = document.getElementById('packages-grid');
  const countBadge = document.getElementById('pkg-count');
  const searchInput = document.getElementById('search-input');
  const filterBtns = document.querySelectorAll('.filter-btn');

  let repoUrl = window.location.origin !== 'null'
    ? window.location.href.replace(/\/index\.html.*$/, '').replace(/\/+$/, '')
    : 'https://Billie0x.github.io';

  let allPackages = [];
  let activeArch = 'all';

  try {
    const res = await fetch('./repo.json', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (data.name) {
        document.title = data.name;
        document.getElementById('repo-name').textContent = data.name;
      }
      if (data.description) {
        document.getElementById('repo-desc').textContent = data.description;
      }
      if (data.baseUrl) {
        repoUrl = data.baseUrl.replace(/\/+$/, '');
      }
      if (data.updatedAt) {
        document.getElementById('updated-at').textContent = `Updated ${new Date(data.updatedAt).toLocaleDateString()}`;
      }
      allPackages = Array.isArray(data.packages) ? data.packages : [];
    }
  } catch {
    // Running locally via file:// fallback
  }

  repoUrlEl.textContent = repoUrl;
  const encoded = encodeURIComponent(repoUrl);
  document.getElementById('add-sileo').href = `sileo://source/${repoUrl}`;
  document.getElementById('add-zebra').href = `zbra://sources/add/${repoUrl}`;
  document.getElementById('add-installer').href = `installer://add/repo=${repoUrl}`;
  document.getElementById('add-cydia').href = `cydia://url/https://cydia.saurik.com/api/share#?source=${encoded}`;

  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(repoUrl);
      copyBtn.textContent = 'Copied!';
      setTimeout(() => (copyBtn.textContent = 'Copy URL'), 1500);
    } catch {
      copyBtn.textContent = 'Select URL';
      setTimeout(() => (copyBtn.textContent = 'Copy URL'), 1500);
    }
  });

  function archBadgeClass(arch) {
    if (arch === 'iphoneos-arm64') return 'arch-rootless';
    if (arch === 'iphoneos-arm64e') return 'arch-roothide';
    if (arch === 'iphoneos-arm') return 'arch-rootful';
    return '';
  }

  function formatSize(bytes) {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function render() {
    const query = searchInput.value.trim().toLowerCase();
    const filtered = allPackages.filter((p) => {
      const archMatch = activeArch === 'all' || p.architecture === activeArch || p.architecture === 'all';
      const queryMatch =
        !query ||
        (p.name || '').toLowerCase().includes(query) ||
        (p.id || '').toLowerCase().includes(query) ||
        (p.description || '').toLowerCase().includes(query);
      return archMatch && queryMatch;
    });

    countBadge.textContent = String(filtered.length);

    if (filtered.length === 0) {
      grid.innerHTML = allPackages.length === 0
        ? `<div class="card empty-state">
            <h3>No packages uploaded yet</h3>
            <p class="muted">Drop your <code>.deb</code> files into <code>debs/rootless/</code>, <code>debs/roothide/</code>, or <code>debs/rootful/</code> and push to GitHub to auto-build for free.</p>
          </div>`
        : `<div class="card empty-state">
            <h3>No matching packages</h3>
            <p class="muted">Try clearing your search or choosing a different architecture filter.</p>
          </div>`;
      return;
    }

    grid.innerHTML = filtered
      .map((p) => {
        const href = p.depictionUrl || `./${p.filename}`;
        return `
          <a class="card pkg-card" href="${escapeHtml(href)}">
            <div class="pkg-head">
              <h3 class="pkg-name">${escapeHtml(p.name)}</h3>
              <span class="pkg-version">v${escapeHtml(p.version)}</span>
            </div>
            <p class="pkg-desc">${escapeHtml(p.description || 'No description provided.')}</p>
            <div class="pkg-meta">
              <span class="arch-pill ${archBadgeClass(p.architecture)}">${escapeHtml(p.architectureLabel || p.architecture)}</span>
              <span>${escapeHtml(formatSize(p.size))}</span>
            </div>
          </a>
        `;
      })
      .join('');
  }

  searchInput.addEventListener('input', render);
  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeArch = btn.dataset.arch;
      filterBtns.forEach((b) => b.classList.toggle('active', b === btn));
      render();
    });
  });

  render();
})();
