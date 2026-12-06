import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createStartScript } from './scripts.js';

export async function createServerScaffold(options: { directory: string; name?: string; type?: string; memory?: string; downloadJar?: boolean; version?: string }): Promise<object> {
  const root = path.resolve(options.directory);
  await mkdir(root, { recursive: true });
  await writeFile(path.join(root, 'eula.txt'), '# Set this to true after reading https://aka.ms/MinecraftEULA\neula=false\n');
  const props = { 'motd': options.name || 'A Minecraft Server', 'max-players': '20', 'online-mode': 'true', 'difficulty': 'normal', 'gamemode': 'survival', 'pvp': 'true', 'server-port': '25565', 'view-distance': '10', 'simulation-distance': '10' };
  await writeFile(path.join(root, 'server.properties'), Object.entries(props).map(([k,v]) => k + '=' + v).join('\n') + '\n');
  const scripts = createStartScript('server.jar', options.memory || '2G');
  await writeFile(path.join(root, 'start.sh'), scripts.sh, { mode: 0o755 }); await writeFile(path.join(root, 'start.bat'), scripts.bat);
  if (options.downloadJar) {
    const type = (options.type || 'paper').toLowerCase(); const version = options.version || 'latest';
    const url = await resolveServerJar(type, version);
    const response = await fetch(url); if (!response.ok) throw new Error('JAR download failed: ' + response.status);
    await writeFile(path.join(root, 'server.jar'), new Uint8Array(await response.arrayBuffer()));
  }
  return { directory: root, files: ['eula.txt', 'server.properties', 'start.sh', 'start.bat'], downloadedJar: Boolean(options.downloadJar) };
}

export async function resolveServerJar(type: string, version: string): Promise<string> {
  if (type === 'paper') {
    const project = await getJson('https://api.papermc.io/v2/projects/paper'); const v = version === 'latest' ? project.versions.at(-1) : version;
    const builds = await getJson('https://api.papermc.io/v2/projects/paper/versions/' + encodeURIComponent(v!)); const build = builds.builds.at(-1);
    const info = await getJson('https://api.papermc.io/v2/projects/paper/versions/' + encodeURIComponent(v!) + '/builds/' + build);
    return 'https://api.papermc.io/v2/projects/paper/versions/' + encodeURIComponent(v!) + '/builds/' + build + '/downloads/' + encodeURIComponent(info.downloads.application.name);
  }
  if (type === 'purpur') {
    const v = version === 'latest' ? (await getJson('https://api.purpurmc.org/v2/purpur')).versions.at(-1) : version;
    const data = await getJson('https://api.purpurmc.org/v2/purpur/' + encodeURIComponent(v!) + '/latest'); return data.downloads.application.url;
  }
  if (type === 'fabric') {
    const v = version === 'latest' ? (await getJson('https://meta.fabricmc.net/v2/versions/game')).find((x: any) => x.stable)?.version : version;
    const loader = (await getJson('https://meta.fabricmc.net/v2/versions/loader')).find((x: any) => x.stable)?.version;
    const installer = (await getJson('https://meta.fabricmc.net/v2/versions/installer')).find((x: any) => x.stable)?.version;
    return 'https://meta.fabricmc.net/v2/versions/loader/' + v + '/' + loader + '/' + installer + '/server/jar';
  }
  if (type === 'vanilla') {
    const manifest = await getJson('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json');
    const v = version === 'latest' ? manifest.latest.release : version;
    const entry = manifest.versions.find((x: any) => x.id === v); if (!entry) throw new Error('Minecraft version not found: ' + v);
    const meta = await getJson(entry.url); return meta.downloads.server.url;
  }
  throw new Error('Unknown server type. Use paper, purpur, fabric, or vanilla.');
}
export async function getJson(url: string): Promise<any> { const r = await fetch(url, { headers: { 'user-agent': 'minecraft-server-builder-mcp/1.0' } }); if (!r.ok) throw new Error('API request failed: ' + r.status + ' ' + url); return r.json(); }
