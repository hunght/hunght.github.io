// Picks the visitor's system for "Download for …" buttons, and swaps pinned installer links
// for the newest matching file in the app's GitHub releases. Without JS, every link still works.
(() => {
  const ua = navigator.userAgent;
  const plat = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
  const touchMac = /Mac/.test(plat) && navigator.maxTouchPoints > 1; // iPadOS reports as a Mac
  const os = /Android/i.test(ua) ? 'android'
    : /iPhone|iPad|iPod/.test(ua) || touchMac ? 'ios'
    : /Mac/i.test(plat) ? 'mac'
    : /Win/i.test(plat) ? 'windows'
    : /Linux|X11|CrOS/i.test(plat) ? 'linux' : null;
  const names = { mac: 'macOS', windows: 'Windows', linux: 'Linux' };

  document.querySelectorAll('[data-auto-download]').forEach((a) => {
    const url = os && a.dataset[`${os}Url`];
    if (!url) return; // phone or unknown system: keep "See platforms"
    a.href = url;
    a.dataset.pattern = a.dataset[`${os}Pattern`] || '';
    a.querySelector('[data-label]').textContent = `Download for ${names[os]}`;
  });

  document.querySelectorAll('[data-platform]').forEach((row) => {
    if (row.dataset.platform === os) row.classList.add('is-yours');
  });

  const cache = {};
  // 100, not 30: mobile tags (mobile-v*) and desktop tags share one repo, so a short page
  // can hide the newest desktop installer behind newer Android releases.
  const releases = (repo) => cache[repo] ??= fetch(`https://api.github.com/repos/${repo}/releases?per_page=100`, {
    headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(6000),
  }).then((r) => (r.ok ? r.json() : [])).then((list) => (Array.isArray(list) ? list : [])
    .filter((r) => !r.draft && !r.prerelease && r.published_at && Array.isArray(r.assets))
    .sort((a, b) => b.published_at.localeCompare(a.published_at))).catch(() => []);

  document.querySelectorAll('[data-repo]').forEach(async (scope) => {
    const repo = scope.dataset.repo;
    const prefix = `https://github.com/${repo}/releases/download/`;
    const links = scope.matches('[data-pattern]') ? [scope] : scope.querySelectorAll('[data-pattern]');
    if (!links.length) return;
    const list = await releases(repo);
    links.forEach((a) => {
      if (!a.dataset.pattern) return;
      const re = new RegExp(a.dataset.pattern, 'i');
      for (const r of list) {
        const asset = r.assets.find((x) => re.test(x.name) &&
          x.browser_download_url === `${prefix}${encodeURIComponent(r.tag_name)}/${encodeURIComponent(x.name)}`);
        if (!asset) continue;
        a.href = asset.browser_download_url;
        const v = a.querySelector('[data-version]');
        // LearnifyTube Android tags are mobile-v1.2.3; show the same v1.2.3 style as desktop.
        if (v) v.textContent = r.tag_name.replace(/^mobile-/, '');
        return;
      }
    });
  });
})();
