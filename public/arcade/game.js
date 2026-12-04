// Inlined into every game page by scripts/build.mjs (not fetched, so it works offline).
// Adds a small "← Arcade" pill that leads back to the hub. It starts as a labelled pill, then shrinks to a faint
// arrow after a few seconds so it stays out of the game's way; hover, focus or a first tap brings the label back.
// On touch screens a tap on the faint arrow only wakes it, so a stray tap mid-game never leaves the game.
// Position comes from games.json "back" (pos tl|tr|bl|br|tc, plus x/y offsets in px), default top-left.
(() => {
  if (window.top !== window || document.getElementById('arcade-back')) return;
  const cfg = (() => { try { return JSON.parse(document.currentScript?.dataset.back || '{}'); } catch { return {}; } })();
  if (cfg.pos === 'none') return;
  let fromHubApp = false;
  try { fromHubApp = sessionStorage.getItem('arcade:hub-app') === '1'; } catch { /* storage blocked */ }
  const pos = cfg.pos || 'tl', x = (+cfg.x || 0) + 8, y = (+cfg.y || 0) + 8;
  const v = pos[0] === 'b' ? 'bottom' : 'top';
  const h = pos[1] === 'r' ? 'right' : 'left';
  const place = pos === 'tc'
    ? `top:calc(env(safe-area-inset-top,0px) + ${y}px);left:50%;transform:translateX(-50%)`
    : `${v}:calc(env(safe-area-inset-${v},0px) + ${y}px);${h}:calc(env(safe-area-inset-${h},0px) + ${x}px)`;

  const host = document.createElement('div');
  host.id = 'arcade-back';
  host.style.cssText = `position:fixed;${place};z-index:2147483647;width:auto;height:auto;margin:0;padding:0;border:0;background:none`;
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>
    a{display:flex;align-items:center;gap:6px;height:30px;min-width:30px;box-sizing:border-box;padding:0 12px 0 9px;border-radius:999px;
      font:600 12.5px/1 system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:.01em;color:#fff;text-decoration:none;
      background:rgba(14,6,9,.62);border:1px solid rgba(255,255,255,.22);box-shadow:0 4px 14px -6px rgba(0,0,0,.7);
      -webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);opacity:.92;cursor:pointer;-webkit-tap-highlight-color:transparent;
      transition:opacity .25s,padding .25s,background .25s;user-select:none;-webkit-user-select:none;touch-action:manipulation}
    a:hover,a:focus-visible{background:rgba(195,18,47,.85);opacity:1;outline:none}
    i{font-style:normal;font-size:15px;line-height:1;margin-top:-1px}
    span{white-space:nowrap;overflow:hidden;max-width:60px;transition:max-width .25s,opacity .2s}
    :host(.min) a{padding:0;justify-content:center;opacity:.42}
    :host(.min) span{max-width:0;opacity:0}
    :host(.min) a:hover,:host(.min) a:focus-visible{opacity:1}
    @media (hover:none){a{height:32px;min-width:32px}}
  </style><a href="${fromHubApp ? '/?source=pwa' : '/'}" aria-label="Back to Foundry Arcade" title="Back to Foundry Arcade"><i aria-hidden="true">←</i><span>Arcade</span></a>`;
  const a = root.querySelector('a');

  let timer = 0;
  const wake = (ms = 3000) => { host.classList.remove('min'); clearTimeout(timer); timer = setTimeout(() => host.classList.add('min'), ms); };
  // Keep the game from seeing presses on the pill (many games treat any tap as "jump" or "drop").
  for (const t of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click', 'keydown'])
    a.addEventListener(t, e => e.stopPropagation());
  a.addEventListener('mouseenter', () => wake(1e9));
  a.addEventListener('mouseleave', () => wake(1200));
  a.addEventListener('focus', () => wake(1e9));
  a.addEventListener('blur', () => wake(1200));
  let woke = 0;
  a.addEventListener('touchstart', () => { if (host.classList.contains('min')) woke = Date.now(); wake(3000); }, { passive: true });
  a.addEventListener('click', e => { if (Date.now() - woke < 700) { e.preventDefault(); woke = 0; } });
  wake(3500);
  const add = () => document.body.append(host);
  document.body ? add() : addEventListener('DOMContentLoaded', add);
})();
