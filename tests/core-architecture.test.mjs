import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { VAULTOS_VERSION, VAULTOS_VERSION_LABEL } from '../os/core/Version.js';
import { createLazyManifest } from '../os/core/lazyManifest.js';
import {
  validateUsername,
  validateEmail,
  evaluatePasswordStrength,
  sanitizeHandleBase,
} from '../os/shared/auth/authValidation.js';
import { formatUgsTitle } from '../os/apps/ugs-hub/titleFormatter.js';
import { solveExpression } from '../os/apps/math/MathCAS.js';
import { solveTriangle, computeStatistics, convertUnit } from '../os/apps/math/MathUtilities.js';
import {
  sanitizeStudioMediaUrl,
  normalizeStudioRecipe,
  encodeRecipeCode,
  decodeRecipeCode
} from '../os/ui/wallpapers/studio/recipe.js';
import { CORE_APP_MANIFESTS, MINI_APP_MANIFESTS } from '../os/core/appCatalog.js';
import { isAppIconKey } from '../os/ui/IconRegistry.js';

test('VaultOS version follows 3-digit semantic versioning and consistent label', () => {
  assert.match(VAULTOS_VERSION, /^\d+\.\d+\.\d+$/);
  assert.equal(VAULTOS_VERSION_LABEL, `VaultOS ${VAULTOS_VERSION}`);
});

test('authValidation enforces username, email, handle, and password strength rules', () => {
  assert.equal(validateUsername('vault_dev99'), null);
  assert.ok(typeof validateUsername('ab') === 'string');
  assert.ok(typeof validateUsername('bad user!') === 'string');

  assert.equal(validateEmail('user@example.com'), null);
  assert.ok(typeof validateEmail('not-an-email') === 'string');

  assert.equal(evaluatePasswordStrength('StrongPass1234!').score, 4);
  assert.equal(evaluatePasswordStrength('123').score, 1);
  assert.equal(sanitizeHandleBase('  Cool User!! '), 'Cool_User');
});

test('formatUgsTitle formats concatenated UGS filenames into clean titles', () => {
  assert.equal(formatUgsTitle('clsubwaysurfers.html'), 'Subway Surfers');
  assert.equal(formatUgsTitle('clgeometrydashlite.html'), 'Geometry Dash Lite');
  assert.equal(formatUgsTitle('clslope.html'), 'Slope');
});

test('MathCAS & MathUtilities modular engines evaluate accurately', () => {
  const linear = solveExpression('2x + 6 = 14');
  assert.equal(linear.error, undefined);
  assert.ok(JSON.stringify(linear).includes('4'));

  const deriv = solveExpression('x^3', 'derivative');
  assert.equal(deriv.error, undefined);
  assert.ok(JSON.stringify(deriv).includes('3'));

  const tri = solveTriangle({ a: 3, b: 4, c: 5 });
  assert.equal(Math.round(tri.solutions[0].area), 6);

  const stats = computeStatistics('2, 4, 4, 6');
  assert.equal(stats.mean, 4);

  const conv = convertUnit('length', 'm', 'cm', '2.5');
  assert.equal(conv.value, 250);
});

test('createLazyManifest loads on demand, mounts, caches, and cleans up', async () => {
  let loadCalls = 0;
  let mountedWith = null;
  let unmounted = false;

  const manifest = createLazyManifest(
    { id: 'test-app', name: 'Test App', icon: 'notes' },
    async () => {
      loadCalls += 1;
      return {
        default: {
          mount(el, ctx) {
            mountedWith = { el, ctx };
            return () => { unmounted = true; };
          },
        },
      };
    }
  );

  // Lightweight mock DOM container
  const fakeContainer = {
    innerHTML: '',
    isConnected: true,
    replaceChildren() { this.innerHTML = ''; },
  };

  manifest.mount(fakeContainer, { instanceId: 'win-1' });
  await new Promise((r) => setTimeout(r, 15));

  assert.equal(loadCalls, 1);
  assert.equal(mountedWith.ctx.instanceId, 'win-1');

  manifest.unmount(fakeContainer);
  assert.equal(unmounted, true);

  // Second mount reuses cached module without reloading
  manifest.mount(fakeContainer, { instanceId: 'win-2' });
  await new Promise((r) => setTimeout(r, 15));
  assert.equal(loadCalls, 1);
  assert.equal(mountedWith.ctx.instanceId, 'win-2');
});

test('architecture invariants: zero createElement("style") in os/ and no legacy JS/Shared files', () => {
  const root = process.cwd();
  const osDir = path.join(root, 'os');
  const legacyDir = path.join(root, 'JS', 'Shared');

  if (fs.existsSync(legacyDir)) {
    const remaining = fs.readdirSync(legacyDir).filter((f) => f.endsWith('.js'));
    assert.equal(remaining.length, 0, `Legacy JS/Shared files remain: ${remaining.join(', ')}`);
  }

  const stack = [osDir];
  const offenders = [];
  while (stack.length > 0) {
    const dir = stack.pop();
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.name.endsWith('.js')) {
        const src = fs.readFileSync(full, 'utf8');
        if (/createElement\s*\(\s*['"]style['"]\s*\)/.test(src)) {
          offenders.push(path.relative(root, full));
        }
      }
    }
  }
  assert.deepEqual(offenders, []);
});

test('Wallpaper Studio recipe supports Topography engine and sanitizes media URLs', () => {
  assert.equal(sanitizeStudioMediaUrl('https://cdn.example.com/bg.mp4'), 'https://cdn.example.com/bg.mp4');
  assert.equal(sanitizeStudioMediaUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeStudioMediaUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(sanitizeStudioMediaUrl('https://example.com/a)b"c'), '');

  const normalized = normalizeStudioRecipe({
    engine: 'topo',
    topoStyle: 'cartography',
    mediaUrl: 'javascript:evil()'
  });
  assert.equal(normalized.engine, 'topo');
  assert.equal(normalized.topoStyle, 'cartography');
  assert.equal(normalized.mediaUrl, '');
  assert.equal(normalized.fx.shaderClick, true);

  const code = encodeRecipeCode({
    engine: 'topo',
    topoStyle: 'ridges',
    mediaUrl: 'https://media.example.com/loop.mp4',
    fx: { click: 'none', shaderClick: false }
  });
  const decoded = decodeRecipeCode(code);
  assert.equal(decoded.engine, 'topo');
  assert.equal(decoded.topoStyle, 'ridges');
  assert.equal(decoded.mediaUrl, 'https://media.example.com/loop.mp4');
  assert.equal(decoded.fx.shaderClick, false);
});

test('Every app in appCatalog has a bespoke dark-glass tile icon', () => {
  const allApps = [...CORE_APP_MANIFESTS, ...MINI_APP_MANIFESTS.values()];
  const missing = allApps.filter((m) => !isAppIconKey(m.icon)).map((m) => `${m.id} (${m.icon})`);
  assert.deepEqual(missing, []);
});
