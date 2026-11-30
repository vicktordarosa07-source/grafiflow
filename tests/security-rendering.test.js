import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { safeExternalHttpUrl } from '../dist/security-utils.js';

const appSource = await readFile(new URL('../dist/app.js', import.meta.url), 'utf8');

test('vehicle source links only accept safe HTTP and HTTPS URLs', () => {
  assert.equal(safeExternalHttpUrl('https://example.com/source?id=1'), 'https://example.com/source?id=1');
  assert.equal(safeExternalHttpUrl('http://example.com/source'), 'http://example.com/source');
  assert.equal(safeExternalHttpUrl('javascript:alert(1)'), '');
  assert.equal(safeExternalHttpUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(safeExternalHttpUrl('https://user:password@example.com'), '');
  assert.equal(safeExternalHttpUrl('https://example.com/' + 'a'.repeat(2048)), '');
});

test('vehicle-glass cards escape the URL after protocol validation', () => {
  assert.match(appSource, /const sourceUrl = safeExternalHttpUrl\(record\.source_url\)/);
  assert.match(appSource, /href="\$\{escapeHtml\(sourceUrl\)\}"/);
  assert.doesNotMatch(appSource, /href="\$\{escapeHtml\(record\.source_url\)\}"/);
});
