import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { loadSculta } from 'sculta-3d';
import { buildScene } from './src/scene.js';
import { PIECES } from './src/layout.js';
import { normalizeSpec } from './src/intent.js';

const port = Number(process.env.PORT || 5173);
const production = process.argv.includes('--production');
const dist = resolve('dist');
const engine = await loadSculta();
const vite = production ? null : await (await import('vite')).createServer({ server: { middlewareMode: true } });

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function sendJson(response, status, payload) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(payload));
}

async function readJson(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 8192) throw new RequestError(413, '指令太长。');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new RequestError(400, '请求内容格式有误。');
  }
}

const contentTypes = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };

async function serveDist(pathname, response) {
  const path = resolve(dist, `.${decodeURIComponent(pathname === '/' ? '/index.html' : pathname)}`);
  if (!path.startsWith(dist + sep)) throw new RequestError(404, '文件不存在。');
  const file = await stat(path).catch(() => null);
  if (!file?.isFile()) throw new RequestError(404, '文件不存在。');
  response.writeHead(200, { 'Content-Type': contentTypes[extname(path)] || 'application/octet-stream', 'Content-Length': file.size });
  createReadStream(path).pipe(response);
}

const server = createServer(async (request, response) => {
  try {
    const { pathname } = new URL(request.url, 'http://localhost');
    if (request.method === 'GET' && pathname === '/api/config') {
      const { plannerMode } = await import('./src/planner.js');
      const mode = await plannerMode();
      return sendJson(response, 200, { mode });
    }
    if (request.method === 'POST' && pathname === '/api/intent') {
      const { prompt, current } = (await readJson(request)) ?? {};
      if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 500) {
        throw new RequestError(400, '请输入 1 到 500 字的创作指令。');
      }
      const { planIntent } = await import('./src/planner.js');
      const intent = await planIntent(prompt.trim(), normalizeSpec(current));
      return sendJson(response, 200, intent);
    }
    if (request.method === 'POST' && pathname === '/api/build') {
      const { spec, format = 'glb', pieceKind = null } = (await readJson(request)) ?? {};
      if (format !== 'glb' && format !== 'obj') throw new RequestError(400, '请选择 GLB 或 OBJ 格式。');
      if (pieceKind !== null && (typeof pieceKind !== 'string' || !Object.hasOwn(PIECES, pieceKind))) {
        throw new RequestError(400, '请选择库里的小件。');
      }
      const start = performance.now();
      const model = buildScene(engine, normalizeSpec(spec), format, pieceKind);
      response.setHeader('Server-Timing', 'build;dur=' + (performance.now() - start).toFixed(1));
      const type = format === 'glb' ? 'model/gltf-binary' : 'model/obj';
      response.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store', 'Content-Length': model.length });
      return response.end(model);
    }
    if (pathname.startsWith('/api/')) throw new RequestError(404, '接口不存在。');
    if (vite) return vite.middlewares(request, response);
    if (request.method !== 'GET') throw new RequestError(405, '请求方式有误。');
    await serveDist(pathname, response);
  } catch (error) {
    if (response.headersSent || response.destroyed) return;
    if (error instanceof RequestError) return sendJson(response, error.status, { error: error.message });
    if (error instanceof RangeError || error instanceof TypeError) return sendJson(response, 400, { error: error.message });
    console.error(error);
    sendJson(response, 500, { error: '模型暂时无法生成，请重试。' });
  }
});

server.listen(port, '127.0.0.1', () => console.log(`一句话建民居 · http://127.0.0.1:${port}`));
