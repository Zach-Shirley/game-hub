// Inlined into every game page by scripts/build.mjs (not fetched, so it works offline). When the game was opened from inside the
// installed hub app (a standalone window with no back button), it shows a small "Arcade" pill
// to get back. In a normal browser tab, or in a game's own installed app, it does nothing.
(() => {
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  let fromHubApp = false;
  try { fromHubApp = sessionStorage.getItem('arcade:hub-app') === '1'; } catch { /* storage blocked */ }
  if (!standalone || !fromHubApp) return;
  const a = document.createElement('a');
  a.href = '/?source=pwa';
  a.textContent = '◂ Arcade';
  a.setAttribute('aria-label', 'Back to Foundry Arcade');
  a.style.cssText = 'position:fixed;left:50%;bottom:10px;transform:translateX(-50%);z-index:2147483647;' +
    'font:600 12px/1 system-ui,sans-serif;color:#fff;text-decoration:none;padding:7px 12px;border-radius:999px;' +
    'background:rgba(20,8,11,.72);border:1px solid rgba(255,46,77,.45);backdrop-filter:blur(6px);opacity:.55;transition:opacity .2s';
  a.onmouseenter = () => { a.style.opacity = '1'; };
  a.onmouseleave = () => { a.style.opacity = '.55'; };
  const add = () => document.body.append(a);
  document.body ? add() : addEventListener('DOMContentLoaded', add);
})();
