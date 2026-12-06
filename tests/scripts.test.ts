import test from 'node:test';
import assert from 'node:assert/strict';
import { createStartScript } from '../dist/builder/scripts.js';
test('creates Unix and Windows launchers with safe memory and Aikar flags', () => {
  const result = createStartScript('paper.jar', '4G');
  assert.match(result.sh, /-Xmx4G/); assert.match(result.sh, /G1GC/); assert.match(result.sh, /-jar "paper.jar" nogui/);
  assert.match(result.bat, /%~dp0/);
  assert.match(createStartScript('server.jar', 'oops').sh, /-Xmx2G/);
});
