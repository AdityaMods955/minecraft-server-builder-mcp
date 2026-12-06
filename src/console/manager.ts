import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { appendFile, mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createBackupArchive } from '../builder/archive.js';
import { readProperties, writeProperties } from '../builder/properties.js';

export type LogLine = { time: string; text: string; stream: 'stdout' | 'stderr' | 'system' };
export class ServerManager {
  private child?: ChildProcessWithoutNullStreams;
  private logs: LogLine[] = [];
  private startedAt?: number;
  constructor(public serverDir = path.resolve(process.env.MC_SERVER_DIR || 'minecraft-server')) {}
  private log(text: string, stream: LogLine['stream'] = 'system'): void {
    this.logs.push({ time: new Date().toISOString(), text, stream });
    if (this.logs.length > 1000) this.logs.splice(0, this.logs.length - 1000);
  }
  status(): object { return { running: Boolean(this.child && this.child.exitCode === null), pid: this.child?.pid ?? null, serverDir: this.serverDir, uptimeSeconds: this.startedAt ? Math.floor((Date.now() - this.startedAt) / 1000) : 0 }; }
  getLogs(limit = 200): LogLine[] { return this.logs.slice(-Math.max(1, Math.min(limit, 1000))); }
  async start(): Promise<object> {
    if (this.child && this.child.exitCode === null) return this.status();
    await mkdir(this.serverDir, { recursive: true });
    const jar = path.join(this.serverDir, 'server.jar');
    try { await stat(jar); } catch { throw new Error('server.jar is missing from ' + this.serverDir); }
    this.child = process.platform === 'win32'
      ? spawn('cmd.exe', ['/c', 'start.bat'], { cwd: this.serverDir, stdio: 'pipe' })
      : spawn('sh', ['start.sh'], { cwd: this.serverDir, stdio: 'pipe' });
    this.startedAt = Date.now();
    const collect = (chunk: Buffer, stream: LogLine['stream']) => { for (const line of chunk.toString().split(/\r?\n/).filter(Boolean)) this.log(line, stream); };
    this.child.stdout.on('data', chunk => collect(chunk as Buffer, 'stdout'));
    this.child.stderr.on('data', chunk => collect(chunk as Buffer, 'stderr'));
    this.child.on('error', error => this.log(error.message));
    this.child.on('exit', (code, signal) => { this.log('Server exited: code=' + code + ' signal=' + signal); this.child = undefined; this.startedAt = undefined; });
    this.log('Server process started'); return this.status();
  }
  async command(command: string): Promise<{ sent: boolean; command: string }> {
    if (!this.child || this.child.exitCode !== null) throw new Error('Server is not running');
    const clean = command.trim(); if (!clean || /[\r\n]/.test(clean)) throw new Error('Command must be a single non-empty line');
    this.child.stdin.write(clean + '\n'); this.log('> ' + clean); return { sent: true, command: clean };
  }
  async stop(): Promise<object> {
    if (!this.child || this.child.exitCode !== null) return this.status();
    await this.command('stop');
    const child = this.child;
    await Promise.race([new Promise<void>(resolve => child.once('exit', () => resolve())), new Promise<void>(resolve => setTimeout(resolve, 15000))]);
    if (child.exitCode === null) child.kill('SIGTERM'); return this.status();
  }
  async properties(updates?: Record<string, string>): Promise<Record<string, string>> {
    const file = path.join(this.serverDir, 'server.properties');
    if (updates) return writeProperties(file, updates);
    try { return await readProperties(file); } catch { return {}; }
  }
  async plugins(): Promise<string[]> {
    try { return (await readdir(path.join(this.serverDir, 'plugins'), { withFileTypes: true })).filter(x => x.isFile() && x.name.endsWith('.jar')).map(x => x.name); } catch { return []; }
  }
  async backup(): Promise<string> {
    const out = path.resolve(this.serverDir, '..', 'backups', 'server-' + new Date().toISOString().replace(/[:.]/g, '-') + '.zip');
    return createBackupArchive(this.serverDir, out);
  }
  async saveLogFile(file: string): Promise<void> { await appendFile(file, this.getLogs().map(x => '[' + x.time + '] ' + x.text).join('\n') + '\n'); }
}
