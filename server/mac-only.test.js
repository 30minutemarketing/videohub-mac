import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { requireMac, MAC_ONLY_MESSAGE } from './mac-only.js';

test('only macOS is accepted', { skip: process.platform !== 'darwin' }, () => {
  assert.doesNotThrow(() => requireMac('darwin'));
  for (const os of ['win32', 'linux']) assert.throws(() => requireMac(os), { message: MAC_ONLY_MESSAGE });
  assert.deepEqual(JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url))).os, ['darwin']);
});
