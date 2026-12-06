import { createServer as createNodeServer } from 'node:http';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import path from 'node:path';
import { ServerManager } from './console/manager.js';
import { createConsoleHttpServer } from './console/http.js';
import { createServerScaffold, getJson } from './builder/create.js';
import { readProperties, writeProperties } from './builder/properties.js';
import { searchAddons, installAddon } from './plugins/addons.js';

function result(value: unknown) { return { content: [{ type: 'text' as const, text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }] }; }
export function createMcpServer(manager = new ServerManager()): McpServer {
  const server = new McpServer({ name: 'minecraft-server-builder', version: '1.0.0' });
  server.tool('mc_versions', 'List available server software versions from live upstream APIs.', { type: z.enum(['paper','purpur','fabric','vanilla']).default('paper') }, async ({ type }) => {
    const data = type === 'paper' ? await getJson('https://api.papermc.io/v2/projects/paper') : type === 'purpur' ? await getJson('https://api.purpurmc.org/v2/purpur') : type === 'fabric' ? await getJson('https://meta.fabricmc.net/v2/versions/game') : await getJson('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json');
    const versions = type === 'vanilla' ? data.versions.map((x: any) => x.id) : type === 'fabric' ? data.map((x: any) => x.version) : data.versions;
    return result({ type, versions: versions.slice(0, 100) });
  });
  server.tool('mc_create_server', 'Create a server folder, configuration and launch scripts; optionally download a server JAR.', { directory: z.string(), name: z.string().optional(), type: z.enum(['paper','purpur','fabric','vanilla']).default('paper'), version: z.string().optional(), memory: z.string().default('2G'), downloadJar: z.boolean().default(false) }, async args => {
    const created = await createServerScaffold(args); manager.serverDir = path.resolve(args.directory); return result(created);
  });
  server.tool('mc_config', 'Read or update Minecraft server.properties.', { directory: z.string().optional(), updates: z.record(z.string()).optional() }, async ({ directory, updates }) => {
    const file = path.join(path.resolve(directory || manager.serverDir), 'server.properties');
    return result(updates ? await writeProperties(file, updates) : await readProperties(file));
  });
  server.tool('mc_search_addons', 'Search plugin/addon catalogs on Modrinth or Hangar.', { query: z.string(), platform: z.enum(['modrinth','hangar']).default('modrinth'), limit: z.number().int().min(1).max(30).default(10) }, async ({ query, platform, limit }) => result(await searchAddons(query, platform, limit)));
  server.tool('mc_install_addon', 'Download a plugin JAR into the server plugins directory.', { projectId: z.string(), platform: z.enum(['modrinth','hangar']).default('modrinth'), version: z.string().optional() }, async ({ projectId, platform, version }) => result(await installAddon(manager.serverDir, projectId, platform, version)));
  server.tool('mc_server_start', 'Start the configured Minecraft server using Java.', {}, async () => result(await manager.start()));
  server.tool('mc_server_stop', 'Stop the configured Minecraft server cleanly.', {}, async () => result(await manager.stop()));
  server.tool('mc_server_status', 'Get the Minecraft process status.', {}, async () => result(manager.status()));
  server.tool('mc_console_cmd', 'Send one command to a running Minecraft server.', { command: z.string() }, async ({ command }) => result(await manager.command(command)));
  server.tool('mc_console_logs', 'Read recent captured Minecraft server output.', { limit: z.number().int().min(1).max(1000).default(200) }, async ({ limit }) => result(manager.getLogs(limit)));
  server.tool('mc_backup', 'Create a ZIP backup of the server folder (excluding logs and cache).', {}, async () => result(await manager.backup()));
  server.tool('mc_web_console', 'Show the local browser console URL and available controls.', {}, async () => result({ url: 'http://127.0.0.1:8791/', api: ['/api/status','/api/logs','/api/command','/api/start','/api/stop','/api/properties','/api/plugins'] }));
  return server;
}

export async function startHttp(port = 8791, host = '127.0.0.1') {
  const manager = new ServerManager(); const web = createConsoleHttpServer(manager);
  const transport = new StreamableHTTPServerTransport({});
  const mcp = createMcpServer(manager); await mcp.connect(transport);
  const router = createNodeServer((req, res) => {
    if (req.url?.split('?')[0] === '/mcp') { void transport.handleRequest(req, res); return; }
    web.emit('request', req, res);
  });
  await new Promise<void>((resolve, reject) => { router.once('error', reject); router.listen(port, host, resolve); });
  return { server: router, manager, url: 'http://' + host + ':' + port };
}
