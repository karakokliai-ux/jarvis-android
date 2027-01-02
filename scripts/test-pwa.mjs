import fs from 'node:fs';
import assert from 'node:assert';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const root = new URL('../', import.meta.url);
const manifest = JSON.parse(fs.readFileSync(new URL('manifest.json', root), 'utf8'));
const sw = fs.readFileSync(new URL('sw.js', root), 'utf8');
const index = fs.readFileSync(new URL('index.html', root), 'utf8');
const pwa = require('../pwa-install-ui.js');

// Manifest: installable, Hebrew/RTL, standalone
assert.equal(manifest.name, 'GRAVIS AI');
assert.equal(manifest.short_name, 'GRAVIS');
assert.equal(manifest.lang, 'he');
assert.equal(manifest.dir, 'rtl');
assert.equal(manifest.display, 'standalone');
assert.ok(manifest.start_url && manifest.scope);
assert.ok(manifest.theme_color && manifest.background_color);
const sizes = manifest.icons.map(i => i.sizes);
assert.ok(sizes.includes('192x192') && sizes.includes('512x512'), 'need 192+512 icons');
assert.ok(manifest.icons.some(i => i.purpose === 'maskable'), 'need maskable icon');

// Icons: served by /api/icon from embedded base64 (text-only repo, no binary PNGs)
const { ICONS } = await import('../api/icon.js');
const expected = { '192': 192, '512': 512, 'maskable': 512, 'apple': 180 };
for (const [key, dim] of Object.entries(expected)) {
  const buf = Buffer.from(ICONS[key], 'base64');
  assert.deepEqual([...buf.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], key + ' not PNG');
  assert.equal(buf.readUInt32BE(16), dim, key + ' width');
  assert.equal(buf.readUInt32BE(20), dim, key + ' height');
}
for (const icon of manifest.icons) {
  assert.ok(icon.src.startsWith('/api/icon?size='), icon.src + ' must use /api/icon');
}
assert.ok(!fs.existsSync(new URL('icons', root)), 'binary icons/ dir must not exist');

// Service worker: static shell only, /api never cached, old gravis caches cleaned
assert.ok(sw.includes("'/api/'") || sw.includes('"/api/"') || sw.includes('/api/'));
assert.ok(/isApi\(url\)\) return/.test(sw), 'api must bypass cache');
assert.ok(sw.includes('gravis-pwa-'));
assert.ok(sw.includes('skipWaiting') && sw.includes('clients.claim'));
assert.ok(sw.includes("req.mode === 'navigate'"), 'network-first navigation');
assert.ok(!sw.includes('cache.addAll(SHELL)') === false);

// index.html: manifest + icons + install UI, and the old SW-killer is gone
assert.ok(index.includes('rel="manifest"'));
assert.ok(index.includes('apple-touch-icon'));
assert.ok(index.includes('/api/icon?size=apple'));
assert.ok(index.includes('pwa-install-ui.js'));
assert.ok(!index.includes('unregister'), 'SW unregister must be removed');
assert.ok(!index.includes('caches.delete'), 'cache wipe must be removed');

// Install UI logic + Hebrew instructions
assert.equal(pwa.shouldShow({ standalone: false, dismissed: false }), true);
assert.equal(pwa.shouldShow({ standalone: true, dismissed: false }), false);
assert.equal(pwa.shouldShow({ standalone: false, dismissed: true }), false);
assert.equal(pwa.isStandalone({ navigator: { standalone: true } }), true);
assert.equal(pwa.isStandalone({ navigator: {}, matchMedia: () => ({ matches: true }) }), true);
assert.equal(pwa.isStandalone({ navigator: {}, matchMedia: () => ({ matches: false }) }), false);
assert.ok(pwa.installInstructions().includes('מסך הבית'));
const ui = fs.readFileSync(new URL('pwa-install-ui.js', root), 'utf8');
assert.ok(ui.includes('beforeinstallprompt'));
assert.ok(ui.includes("register('./sw.js')"));
assert.ok(ui.includes('התקן את GRAVIS'));
console.log('pwa ok');
