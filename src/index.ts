import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createMcpServer, startHttp } from './server.js';
if (process.argv.includes('--stdio')) {
  const server = createMcpServer();
  await server.connect(new StdioServerTransport());
} else {
  const port = Number(process.env.PORT || 8791);
  const running = await startHttp(port, '127.0.0.1');
  console.error('Minecraft MCP and Web Console listening at ' + running.url + '/ (MCP: /mcp)');
}
