import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

const source = readFileSync(new URL('../avatar3d.js', import.meta.url), 'utf8');

test('Three.js loader uses the supported ES module build', () => {
  assert.match(source, /three@0\.160\.0\/build\/three\.module\.js/);
  assert.match(source, /return import\(THREE_MODULE\)/);
  assert.doesNotMatch(source, /build\/three\.min\.js/);
});

test('avatar keeps a graceful fallback and reduced-motion support', () => {
  assert.match(source, /prefers-reduced-motion:\s*reduce/);
  assert.match(source, /dataset\.avatar='fallback'/);
  assert.match(source, /\.catch\(\(\)=>/);
});

test('animation pauses while the document is hidden', () => {
  assert.match(source, /visibilitychange/);
  assert.match(source, /cancelAnimationFrame\(raf\)/);
});
