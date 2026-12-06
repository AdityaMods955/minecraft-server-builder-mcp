import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createConsoleHttpServer } from '../dist/console/http.js';
import { ServerManager } from '../dist/console/manager.js';

test('web page and JSON routes serve console controls and editable properties', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mc-console-'));
  const manager = new ServerManager(dir); await writeFile(path.join(dir, 'server.properties'), 'motd=Initial\n');
  const server = createConsoleHttpServer(manager); await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address(); assert.ok(addr && typeof addr !== 'string'); const base = 'http://127.0.0.1:' + addr.port;
  try {
    const page = await fetch(base + '/'); assert.equal(page.status, 200); assert.match(await page.text(), /Server Console/);
    const status = await (await fetch(base + '/api/status')).json() as { running: boolean }; assert.equal(status.running, false);
    const saved = await fetch(base + '/api/properties', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ properties: { motd: 'Updated', pvp: 'false' } }) });
    assert.equal(saved.status, 200); assert.deepEqual((await saved.json() as any).properties, { motd: 'Updated', pvp: 'false' });
    assert.deepEqual((await (await fetch(base + '/api/plugins')).json() as any).plugins, []);
    assert.equal((await fetch(base + '/missing')).status, 404);
  } finally { await new Promise<void>(resolve => server.close(() => resolve())); await rm(dir, { recursive: true, force: true }); }
});
