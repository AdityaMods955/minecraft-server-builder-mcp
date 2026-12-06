import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import JSZip from 'jszip';
import { createBackupArchive } from '../dist/builder/archive.js';
test('backup archives server files while skipping logs and cache', async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), 'mc-backup-'));
  try {
    const root = path.join(temp, 'server'); await mkdir(path.join(root, 'logs'), { recursive: true }); await mkdir(path.join(root, 'cache'));
    await writeFile(path.join(root, 'server.properties'), 'motd=Test'); await writeFile(path.join(root, 'logs', 'latest.log'), 'skip'); await writeFile(path.join(root, 'cache', 'tmp'), 'skip');
    const output = await createBackupArchive(root, path.join(temp, 'backup.zip'));
    const zip = await JSZip.loadAsync(await readFile(output));
    assert.ok(zip.file('server.properties')); assert.equal(zip.file('logs/latest.log'), null); assert.equal(zip.file('cache/tmp'), null);
  } finally { await rm(temp, { recursive: true, force: true }); }
});
