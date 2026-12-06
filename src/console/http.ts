import { createServer, type IncomingMessage, type ServerResponse, type Server } from 'node:http';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ServerManager } from './manager.js';
import { consoleHtml } from '../web/console.js';
import { installAddon } from '../plugins/addons.js';

async function body(req: IncomingMessage): Promise<Record<string, unknown>> {
  let raw = ''; for await (const chunk of req) { raw += chunk; if (raw.length > 1_000_000) throw new Error('Request body too large'); }
  if (!raw) return {};
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Expected a JSON object');
  return { ...(parsed as Record<string, unknown>) };
}
function json(res: ServerResponse, code: number, data: unknown): void { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(data)); }
export function createConsoleHttpServer(manager = new ServerManager()): Server {
  return createServer(async (req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    if (req.method === 'GET' && url.pathname === '/') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(consoleHtml); return; }
    try {
      if (req.method === 'GET' && url.pathname === '/api/status') return json(res, 200, manager.status());
      if (req.method === 'GET' && url.pathname === '/api/logs') return json(res, 200, { logs: manager.getLogs(Number(url.searchParams.get('limit')) || 200) });
      if (req.method === 'GET' && url.pathname === '/api/properties') return json(res, 200, { properties: await manager.properties() });
      if (req.method === 'GET' && url.pathname === '/api/plugins') return json(res, 200, { plugins: await manager.plugins() });
      if (req.method === 'POST') {
        const input = await body(req);
        if (url.pathname === '/api/start') return json(res, 200, await manager.start());
        if (url.pathname === '/api/stop') return json(res, 200, await manager.stop());
        if (url.pathname === '/api/command') return json(res, 200, await manager.command(String(input.command ?? '')));
        if (url.pathname === '/api/properties') {
          const props = input.properties;
          if (!props || typeof props !== 'object' || Array.isArray(props)) throw new Error('properties must be an object');
          const normalized: Record<string, string> = {};
          for (const [k, v] of Object.entries(props)) { if (!/^[\w.-]+$/.test(k) || typeof v !== 'string' || /[\r\n]/.test(v)) throw new Error('Invalid property key or value'); normalized[k] = v; }
          return json(res, 200, { properties: await manager.properties(normalized) });
        }
        if (url.pathname === '/api/plugins') {
          const projectId = String(input.projectId ?? '').trim();
          if (!projectId) throw new Error('projectId is required');
          const platform = input.platform === 'hangar' ? 'hangar' : 'modrinth';
          const file = await installAddon(manager.serverDir, projectId, platform, typeof input.version === 'string' ? input.version : undefined);
          return json(res, 200, { installed: file, plugins: await manager.plugins() });
        }
        if (url.pathname === '/api/backup') return json(res, 200, { path: await manager.backup() });
      }
      json(res, 404, { error: 'Not found' });
    } catch (error) { json(res, 400, { error: error instanceof Error ? error.message : 'Request failed' }); }
  });
}
