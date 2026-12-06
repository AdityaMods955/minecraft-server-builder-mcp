import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { getJson } from '../builder/create.js';
export type Addon = { name: string; projectId: string; platform: string; summary: string; url?: string };
export async function searchAddons(query: string, platform = 'modrinth', limit = 10): Promise<Addon[]> {
  const count = Math.max(1, Math.min(30, limit));
  if (platform === 'modrinth') {
    const data = await getJson('https://api.modrinth.com/v2/search?query=' + encodeURIComponent(query) + '&limit=' + count + '&facets=' + encodeURIComponent('[['+'"project_type:plugin"'+']]'));
    return data.hits.map((x: any) => ({ name: x.title, projectId: x.project_id, platform, summary: x.description, url: 'https://modrinth.com/plugin/' + x.slug }));
  }
  if (platform === 'hangar') {
    const data = await getJson('https://hangar.papermc.io/api/v1/projects?query=' + encodeURIComponent(query) + '&limit=' + count);
    return (data.result || []).map((x: any) => ({ name: x.name, projectId: x.name, platform, summary: x.description, url: 'https://hangar.papermc.io/' + x.namespace + '/' + x.name }));
  }
  throw new Error('platform must be modrinth or hangar');
}
export async function installAddon(serverDir: string, projectId: string, platform = 'modrinth', version?: string): Promise<string> {
  let url: string; let fileName: string;
  if (platform === 'modrinth') {
    const versions = await getJson('https://api.modrinth.com/v2/project/' + encodeURIComponent(projectId) + '/version');
    const chosen = versions.find((v: any) => !version || v.version_number === version || v.id === version) || versions[0];
    if (!chosen?.files?.length) throw new Error('No downloadable project version found');
    const file = chosen.files.find((f: any) => f.primary) || chosen.files[0]; url = file.url; fileName = file.filename;
  } else if (platform === 'hangar') {
    const project = projectId.split('/'); if (project.length !== 2) throw new Error('Hangar projectId must be namespace/name');
    const data = await getJson('https://hangar.papermc.io/api/v1/projects/' + project.map(encodeURIComponent).join('/') + '/versions');
    const chosen = (data.result || []).find((v: any) => !version || v.name === version) || data.result?.[0];
    if (!chosen) throw new Error('No Hangar release found');
    url = 'https://hangar.papermc.io/api/v1/projects/' + project.map(encodeURIComponent).join('/') + '/versions/' + encodeURIComponent(chosen.name) + '/download'; fileName = project[1] + '.jar';
  } else throw new Error('platform must be modrinth or hangar');
  const response = await fetch(url); if (!response.ok) throw new Error('Addon download failed: ' + response.status);
  if (!/\.jar$/i.test(fileName)) fileName += '.jar';
  const targetDir = path.join(path.resolve(serverDir), 'plugins'); await mkdir(targetDir, { recursive: true });
  const target = path.join(targetDir, path.basename(fileName)); await writeFile(target, new Uint8Array(await response.arrayBuffer())); return target;
}
