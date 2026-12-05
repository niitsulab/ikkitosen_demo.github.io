// Web demo chrome: a "WEB DEMO" badge next to the title.  (Scenario bar / tour are added in later steps.)
const place = () => {
  if (document.querySelector('.web-demo-badge')) return true;
  const t = document.querySelector('#workspaceTitle'); if (!t) return false;
  const b = document.createElement('span'); b.className = 'web-demo-badge'; b.textContent = 'WEB DEMO · PRECOMPUTED DATA'; t.before(b); return true;
};
if (!place()) new MutationObserver((_, o) => { if (place()) o.disconnect(); }).observe(document.documentElement, {childList: true, subtree: true});
