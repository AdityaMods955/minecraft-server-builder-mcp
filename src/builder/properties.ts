import { readFile, writeFile } from 'node:fs/promises';
export type Properties = Record<string, string>;
export function parseProperties(text: string): Properties {
  const result: Properties = {};
  for (const raw of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith('!')) continue;
    const found = raw.match(/^\s*([^=:\s]+)\s*(?:[=:]|\s)\s*(.*?)\s*$/);
    if (found) result[found[1]!] = found[2]!;
  }
  return result;
}
export function updateProperties(text: string, updates: Properties): string {
  const pending = new Map(Object.entries(updates));
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).map(line => {
    const found = line.match(/^\s*([^=:\s]+)\s*(?:[=:]|\s)/);
    if (!found || !pending.has(found[1]!)) return line;
    const key = found[1]!; const value = pending.get(key)!; pending.delete(key);
    return key + '=' + value;
  });
  for (const [key, value] of pending) lines.push(key + '=' + value);
  while (lines.at(-1) === '') lines.pop();
  return lines.join('\n');
}
export async function readProperties(path: string): Promise<Properties> { return parseProperties(await readFile(path, 'utf8')); }
export async function writeProperties(path: string, updates: Properties): Promise<Properties> {
  let text = ''; try { text = await readFile(path, 'utf8'); } catch { /* Create a new file. */ }
  const next = updateProperties(text, updates); await writeFile(path, next + '\n', 'utf8'); return parseProperties(next);
}
