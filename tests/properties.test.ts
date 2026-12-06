import test from 'node:test';
import assert from 'node:assert/strict';
import { parseProperties, updateProperties } from '../dist/builder/properties.js';

test('parses Java properties comments, separators and values', () => {
  assert.deepEqual(parseProperties('# comment\nmotd=Hello world\nmax-players: 12\nonline-mode true\n'), { motd: 'Hello world', 'max-players': '12', 'online-mode': 'true' });
});
test('updates existing keys and appends missing properties', () => {
  assert.equal(updateProperties('# keep\nmotd=Old\n', { motd: 'New', pvp: 'false' }), '# keep\nmotd=New\npvp=false');
});
