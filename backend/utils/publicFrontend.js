const express = require('express');
const path = require('node:path');
const fs = require('node:fs/promises');

// Block access to all server files, node_modules, configuration, logs, and audit data
const BLOCKED_PATTERNS = [/^(backend|node_modules|android|android-audit|assets|frontend|config|models|routes|utils|test|README\.md|ALL_CODE\.md|package-lock\.json|render\.yaml|project_codebase\.zip|.*\.env|.*\.log|.*\.json)$/i, /^\./];

const PUBLIC_MOUNTS = ['/assets', '/pages', '/admin', '/frontend/assets'];
const PUBLIC_TYPES = new Set(['.html', '.css', '.js', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.ico', '.avif', '.woff', '.woff2', '.ttf', '.otf', '.mp4', '.webm']);

function mountPublicFrontend(app, root) {
  const options = {
    dotfiles: 'deny', index: false, redirect: false,
    setHeaders(res, file) {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      if (/\.(html|js|css)$/i.test(file)) res.setHeader('Cache-Control', 'no-store');
    }
  };

  for (const mount of PUBLIC_MOUNTS) {
    const directory = path.resolve(root, '.' + mount);
    app.use(mount, async (req, res, next) => {
      try {
        const decoded = decodeURIComponent(req.path);
        const parts = decoded.split(/[\\/]/);

        // Strict blocking of sensitive directories and patterns
        if (parts.some(p => BLOCKED_PATTERNS.some(re => re.test(p))) || !PUBLIC_TYPES.has(path.extname(decoded).toLowerCase())) {
          return res.sendStatus(404);
        }

        const file = await fs.realpath(path.resolve(directory, '.' + decoded));
        const realRoot = await fs.realpath(directory);
        if (!file.startsWith(realRoot + path.sep)) return res.sendStatus(404);
        next();
      } catch (_) { res.sendStatus(404); }
    }, express.static(directory, options));
  }

  app.get(['/', '/index.html'], (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(path.join(root, 'index.html'));
  });
}

module.exports = { mountPublicFrontend };
