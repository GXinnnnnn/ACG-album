'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

// SetCtlColors parses colors at compile time. Runtime variables silently become
// zero (black), even when those variables contain valid hexadecimal strings.
// Run without compiling or launching an installer:
// node --test build/installer-colors.test.cjs
const files = ['installer.nsh', 'installer-theme.nsh'];
const sources = files.map((name) => [name, fs.readFileSync(path.join(__dirname, name), 'utf8')]);
const defines = new Map();
for (const [, source] of sources) {
  for (const match of source.matchAll(/^\s*!define\s+(\w+)\s+"([^"]*)"/gm)) {
    defines.set(match[1], match[2]);
  }
}
function resolve(value) {
  return value.replace(/\$\{(\w+)\}/g, (_, name) => defines.get(name) ?? `UNDEFINED:${name}`);
}

test('installer SetCtlColors arguments resolve to compile-time colors', () => {
  let count = 0;
  for (const [name, source] of sources) {
    for (const [index, line] of source.split(/\r?\n/).entries()) {
      const match = line.match(/^\s*SetCtlColors\s+\S+\s+(.+?)(?:\s*;.*)?$/i);
      if (!match || match[1].trim() === '/BRANDING') continue;
      const tokens = match[1].match(/"[^"]*"|\S+/g) ?? [];
      assert.equal(tokens.length, 2, `${name}:${index + 1}: explicit foreground and background`);
      for (const token of tokens) {
        const color = resolve(token.replace(/^"|"$/g, ''));
        assert.match(color, /^(?:[\da-f]{6}|SYSCLR:\d+|transparent|)$/i,
          `${name}:${index + 1}: SetCtlColors cannot use runtime color ${token}`);
      }
      count++;
    }
  }
  assert.ok(count > 0, 'Expected installer color instructions');
});

test('normal installer body and secondary text meet 4.5:1 contrast', () => {
  function luminance(hex) {
    const channels = hex.match(/../g).map((channel) => parseInt(channel, 16) / 255)
      .map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
    return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  }
  const background = luminance(defines.get('ACG_SURFACE'));
  for (const name of ['ACG_TEXT', 'ACG_SOFT']) {
    const contrast = (background + 0.05) / (luminance(defines.get(name)) + 0.05);
    assert.ok(contrast >= 4.5, `${name}: ${contrast.toFixed(2)}:1`);
  }
});
