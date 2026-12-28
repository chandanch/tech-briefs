"use strict";
const BriefUI = (() => {
  const paths = {
    moon:'M20.8 14.2A9.1 9.1 0 0 1 9.8 3.2a9.1 9.1 0 1 0 11 11Z',
    sun:'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41m0-14.14-1.41 1.41M6.34 17.66l-1.41 1.41',
    search:'M20.8 20.8 16 16M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0',
    bookmark:'M5.25 4.5a2 2 0 0 1 2-2h9.5a2 2 0 0 1 2 2v17L12 17l-6.75 4.5Z',
    left:'M20 12H4m7-7-7 7 7 7',right:'M4 12h16m-7-7 7 7-7 7',up:'M12 20V4m-7 7 7-7 7 7',
    chevron:'m6 9 6 6 6-6',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6.7V12l3.5 2',
    bulb:'M9 18h6M10 21h4M9 15.5c0-2-3.5-2.8-3.5-7.1a6.5 6.5 0 1 1 13 0c0 4.3-3.5 5.1-3.5 7.1M9 8.4A3 3 0 0 1 12 5.5',
    github:'M9 21.5c-4 1-4-2-5.5-2.5M15 22v-3.5c0-1-.1-1.6-.6-2.1 3.8-.5 6.6-2.3 6.6-6.4 0-1.6-.6-3-1.7-4.1.2-1 .2-2.3-.3-3.5-1.3 0-3.1 1-4.1 1.6a13 13 0 0 0-5.8 0C8 3.4 6.3 2.4 5 2.4c-.5 1.2-.5 2.5-.3 3.5C3.6 7 3 8.4 3 10c0 4.1 2.8 5.9 6.6 6.4-.5.5-.6 1.1-.6 2.1V22',
    cloud:'M7 18.5a5 5 0 0 1-1-9.9 6.5 6.5 0 0 1 12.6 1A4.5 4.5 0 0 1 18 18.5Z',
    graph:'M15 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M8 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0M6.4 15.3l4.2-7.6m2.8 0 4.2 7.6M8 18h8',
    layers:'m2 7 10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5',
    code:'m7 7-5 5 5 5M17 7l5 5-5 5m-4-13-4 16',
    chip:'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3',
    chart:'M3 3v18h18M7 16v-4m5 4V5m5 11V9',
    agent:'M3 10q0-3 3-3h12q3 0 3 3v7q0 3-3 3H6q-3 0-3-3ZM12 3v4m-2-4h4M8 12v3m8-3v3M1 12v3m22-3v3'
  };
  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    svg.classList.add('tb-icon');
    const path = document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d', paths[name] || paths.layers);
    svg.append(path);
    return svg;
  }
  document.querySelectorAll('[data-icon]').forEach(node => node.prepend(icon(node.dataset.icon)));

  // The site shares its GitHub Pages host with other projects.
  const siteRoot = new URL('../', document.currentScript.src);
  function configureLink(a) {
    if (a.protocol !== 'https:' && a.protocol !== 'http:') return;
    const internal = a.origin === siteRoot.origin &&
      (a.pathname.startsWith(siteRoot.pathname) || a.pathname === siteRoot.pathname.slice(0, -1));
    if (internal || a.hasAttribute('download')) return;
    a.target = '_blank';
    a.relList.add('noopener');
    if (!a.title) a.title = 'Opens in a new tab';
  }
  document.querySelectorAll('a[href]').forEach(configureLink);

  const themeKey = 'tech-briefs.theme';
  const system = matchMedia('(prefers-color-scheme: dark)');
  const theme = document.createElement('button');
  theme.type = 'button';
  theme.className = 'tb-icon-button tb-theme';
  theme.append(icon('moon'),icon('sun'));
  document.querySelector('.tb-bar .tb-tools').append(theme);
  const tint = document.querySelector('meta[name="theme-color"]') || document.createElement('meta');
  tint.name = 'theme-color';
  if (!tint.isConnected) document.head.append(tint);

  let preference;
  function applyTheme() {
    const dark = preference ? preference === 'dark' : system.matches;
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    tint.content = dark ? '#101618' : '#ffffff';
    theme.title = dark ? 'Switch to light theme' : 'Switch to dark theme';
    theme.setAttribute('aria-label',theme.title);
  }
  function syncTheme() {
    try {
      const value = localStorage.getItem(themeKey);
      preference = value === 'dark' || value === 'light' ? value : null;
    } catch { /* Keep the in-memory choice when browser storage is disabled. */ }
    applyTheme();
  }
  syncTheme();
  system.addEventListener('change',applyTheme);
  theme.addEventListener('click',() => {
    preference = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme();
    try { localStorage.setItem(themeKey,preference); }
    catch { notify('Browser storage is off. This theme applies to this page only.'); }
  });

  const key = 'tech-briefs.saved.v1';
  function loadSaved() {
    try {
      const values = JSON.parse(localStorage.getItem(key) || '[]');
      if (Array.isArray(values)) return new Set(values.filter(v => typeof v === 'string'));
    } catch {}
    return new Set();
  }
  let saved = loadSaved(), timer;
  function notify(message) {
    const toast = document.getElementById('tb-toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(timer);
    timer = setTimeout(() => toast.classList.remove('show'), 2400);
  }
  function refreshButton(button) {
    const selected = saved.has(button.dataset.save);
    const action = selected ? 'Remove from saved' : 'Save brief';
    button.setAttribute('aria-pressed',String(selected));
    button.setAttribute('aria-label',action + ' — ' + button.dataset.title);
    button.title = action;
    const label = button.querySelector('span');
    if (label) label.textContent = selected ? 'Saved' : 'Save';
  }
  function bookmark(file, title, withLabel=false) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = withLabel ? 'tb-save' : 'tb-icon-button';
    button.dataset.save = file;
    button.dataset.title = title;
    button.append(icon('bookmark'));
    if (withLabel) button.append(document.createElement('span'));
    refreshButton(button);
    return button;
  }
  function refresh() {
    document.querySelectorAll('[data-save]').forEach(refreshButton);
    document.querySelectorAll('.saved-count').forEach(badge => {
      badge.hidden = !saved.size;
      badge.textContent = saved.size;
    });
    document.dispatchEvent(new Event('briefs:saved'));
  }
  document.addEventListener('click',event => {
    const button = event.target.closest('button[data-save]');
    if (!button) return;
    const file = button.dataset.save;
    if (saved.has(file)) saved.delete(file);
    else saved.add(file);
    try {
      localStorage.setItem(key,JSON.stringify(Array.from(saved)));
      notify(saved.has(file) ? 'Saved in this browser' : 'Removed from saved');
    } catch { notify('Storage unavailable. Changes last until you leave this page.'); }
    refresh();
    button.classList.add('popped');
    setTimeout(() => button.classList.remove('popped'),350);
  });
  window.addEventListener('storage',event => {
    if (!event.key || event.key === themeKey) syncTheme();
    if (!event.key || event.key === key) {saved = loadSaved(); refresh();}
  });
  window.addEventListener('pageshow',event => {
    if(event.persisted) {syncTheme(); saved = loadSaved(); refresh();}
  });
  refresh();
  return {icon, bookmark, configureLink, isSaved:file => saved.has(file)};
})();
