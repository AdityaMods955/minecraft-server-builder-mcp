import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import JSZip from 'jszip';
export async function createBackupArchive(sourceDir: string, outputFile: string): Promise<string> {
  const zip = new JSZip(); const root = path.resolve(sourceDir);
  async function add(dir: string): Promise<void> {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (entry.name === 'logs' || entry.name === 'cache') continue;
      const full = path.join(dir, entry.name); const rel = path.relative(root, full).split(path.sep).join('/');
      if (entry.isDirectory()) await add(full); else if (entry.isFile()) zip.file(rel, await readFile(full));
    }
  }
  await add(root); const target = path.resolve(outputFile);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
  return target;
}
