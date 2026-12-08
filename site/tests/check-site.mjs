import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pages = ['index.html', 'work-manager.html'];

for (const page of pages) {
  const file = path.join(root, page);
  const html = fs.readFileSync(file, 'utf8');
  assert.match(html, /<html[^>]+lang=/i, `${page}: language metadata missing`);
  assert.match(html, /<meta[^>]+name="viewport"/i, `${page}: viewport metadata missing`);
  assert.equal(html.includes(String.raw`\n`), false, `${page}: literal backslash-n leaked into markup or script`);

  const ids = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length, `${page}: duplicate element IDs found`);

  const inlineScripts = [...html.matchAll(/<script(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi)];
  for (const [index, match] of inlineScripts.entries()) {
    new vm.Script(match[1], { filename: `${page}:inline-script-${index + 1}` });
  }

  const refs = [...html.matchAll(/\b(?:href|src)=["']([^"']+)["']/gi)].map(match => match[1]);
  for (const ref of refs) {
    if (/^(?:https?:|data:|mailto:|tel:|#|javascript:)/i.test(ref)) continue;
    const clean = ref.split(/[?#]/, 1)[0];
    if (!clean) continue;
    const target = path.resolve(path.dirname(file), clean);
    assert.ok(fs.existsSync(target), `${page}: local asset missing: ${ref}`);
  }
}

const manifestPath = path.join(root, 'manifest.webmanifest');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
assert.equal(manifest.lang, 'fa');
assert.equal(manifest.dir, 'rtl');
assert.ok(manifest.start_url && manifest.scope);

for (const file of ['sw.js', 'avatar3d.js']) {
  const source = fs.readFileSync(path.join(root, file), 'utf8');
  new vm.Script(source, { filename: file });
  assert.equal(source.includes(String.raw`\n`), false, `${file}: suspicious literal backslash-n`);
}

const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
assert.match(sw, /const CACHE='nova-shell-v2'/);
assert.match(sw, /SHELL_URLS\.has\(url\.href\)/);
assert.match(sw, /request\.method!=='GET'/);

const work = fs.readFileSync(path.join(root, 'work-manager.html'), 'utf8');
assert.match(work, /iso\(d\)===v/, 'strict calendar date validation missing');
assert.match(work, /nova_work_monthly_salary/, 'configurable salary setting missing');
assert.doesNotMatch(work, /45000000\*/, 'hard-coded salary formula remains');

console.log('Nova site checks passed: HTML metadata, IDs, inline JavaScript syntax, local assets, manifest, service worker policy and work-manager validation.');
