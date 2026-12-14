import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// Puts the real site address into the share tags (og:image must be a full address).
// On Netlify the URL variable is set for you. Locally it stays empty.
function siteUrl(): Plugin {
  const base = (process.env.SITE_URL || process.env.URL || '').replace(/\/$/, '');
  return {
    name: 'site-url',
    transformIndexHtml: (html) => html.replaceAll('__SITE_URL__', base),
  };
}

// Warns when a contact in src/config.ts still says TODO.
function todoCheck(): Plugin {
  return {
    name: 'todo-check',
    buildStart() {
      const file = path.resolve(process.cwd(), 'src/config.ts');
      if (!fs.existsSync(file)) return;
      const left = [...fs.readFileSync(file, 'utf8').matchAll(/^\s*(\w+):\s*'(TODO[^']*)'/gm)].map((m) => m[1]);
      if (left.length) this.warn(`src/config.ts still says TODO for: ${left.join(', ')}`);
    },
  };
}

export default defineConfig({
  plugins: [react(), siteUrl(), todoCheck()],
});
