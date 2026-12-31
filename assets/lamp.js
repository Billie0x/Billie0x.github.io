// Tuggle's lamp, hanging in the top right corner. Pull it and let go to switch dark mode.
// This runs before the page is drawn, so a saved dark mode never flashes white.
(() => {
  const root = document.documentElement;
  const here = document.currentScript.src;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const isDark = () => root.dataset.theme === 'dark';
  const setTheme = (dark) => {
    root.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#000000' : '#f3f2f7');
  };
  let saved = null;
  try { saved = localStorage.getItem('theme'); } catch { /* storage is off */ }
  setTheme(saved === 'dark');

  document.addEventListener('DOMContentLoaded', () => {
    const lamp = document.createElement('button');
    lamp.className = 'lamp';
    lamp.type = 'button';
    lamp.title = 'Pull me';
    lamp.setAttribute('aria-label', 'Dark mode');
    lamp.setAttribute('aria-pressed', String(isDark()));
    lamp.innerHTML = `<span class="lamp-swing"><span class="lamp-chain"></span><span class="lamp-bulb">
      <img src="${new URL('lamp-off.svg', here)}" alt="" draggable="false" /><img class="lamp-lit" src="${new URL('lamp-lit.svg', here)}" alt="" draggable="false" />
    </span></span>`;
    document.body.prepend(lamp);
    const swing = lamp.firstElementChild;
    const bulb = lamp.querySelector('.lamp-bulb');

    // The lamp is a weight on a chain: it has an angle, a stretch, and a speed for each.
    const PULL = 34; // how far down counts as a pull
    let angle = 0, stretch = 0, turning = 0, bouncing = 0;
    let hold = null, dragged = false, frame = 0, before = 0;

    const show = () => {
      swing.style.transform = `rotate(${angle}rad)`;
      lamp.style.setProperty('--stretch', `${stretch}px`);
    };
    const wake = () => {
      if (frame) return;
      before = performance.now();
      frame = requestAnimationFrame(move);
    };
    function move(now) {
      frame = 0;
      let left = Math.min(now - before, 40) / 1000;
      before = now;
      if (hold) return;
      for (; left > 0; left -= 0.004) {
        turning += (-34 * angle - 1.5 * turning) * 0.004;
        angle += turning * 0.004;
        bouncing += (-420 * stretch - 15 * bouncing) * 0.004;
        stretch = Math.max(-10, stretch + bouncing * 0.004);
      }
      if (Math.abs(angle) + Math.abs(turning) < 0.004 && Math.abs(stretch) + Math.abs(bouncing) < 0.4) angle = stretch = turning = bouncing = 0;
      else frame = requestAnimationFrame(move);
      show();
    }
    const push = (turn, bounce = 0) => {
      if (still.matches) return;
      turning += turn;
      bouncing += bounce;
      wake();
    };

    function toggle() {
      const dark = !isDark();
      const change = () => {
        setTheme(dark);
        lamp.setAttribute('aria-pressed', String(dark));
      };
      try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch { /* storage is off */ }
      if (!document.startViewTransition || still.matches) return change();
      // Night (or day) spreads out from the bulb.
      const r = bulb.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      document.startViewTransition(change).ready.then(() => {
        root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] },
          { duration: 650, easing: 'cubic-bezier(.45, 0, .25, 1)', pseudoElement: '::view-transition-new(root)' });
      }).catch(() => {});
    }

    lamp.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      const top = lamp.getBoundingClientRect();
      const r = bulb.getBoundingClientRect();
      const x = top.left + top.width / 2;
      hold = { x: e.clientX, y: e.clientY, dx: r.left + r.width / 2 - x, dy: r.top + r.height / 2 - top.top, rest: 0 };
      hold.rest = Math.hypot(hold.dx, hold.dy) - stretch;
      dragged = false;
      turning = bouncing = 0;
      lamp.setPointerCapture(e.pointerId);
    });
    lamp.addEventListener('pointermove', (e) => {
      if (!hold) return;
      const dx = e.clientX - hold.x;
      const dy = e.clientY - hold.y;
      if (Math.hypot(dx, dy) > 5) dragged = true;
      if (!dragged) return;
      const x = hold.dx + dx;
      const y = Math.max(20, hold.dy + dy);
      angle = Math.max(-1.1, Math.min(1.1, Math.atan2(-x, y)));
      const pull = Math.max(0, Math.hypot(x, y) - hold.rest);
      stretch = 130 * (1 - Math.exp(-pull / 130)); // harder the further it goes
      show();
    });
    const letGo = (e) => {
      if (!hold) return;
      hold = null;
      const pulled = e.type === 'pointerup' && dragged && stretch > PULL;
      if (still.matches) {
        angle = stretch = 0;
        show();
      } else wake();
      if (pulled) toggle();
    };
    lamp.addEventListener('pointerup', letGo);
    lamp.addEventListener('pointercancel', letGo);
    // A tap or the keyboard gives it a small tug.
    lamp.addEventListener('click', () => {
      if (dragged) return void (dragged = false);
      push(0.9, 420);
      toggle();
    });

    push(0.8); // a little sway on arrival, so it looks like something to touch
  });
})();
