// Runs before the page is drawn, so it never flashes in the wrong colors.
(() => {
  let saved = null;
  try { saved = localStorage.getItem('lights'); } catch { /* storage is off */ }
  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.lights = saved || (dark ? 'off' : 'on');
})();
