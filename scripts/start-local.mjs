import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('../', import.meta.url));
const url = 'http://127.0.0.1:5173/';

async function ready() {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(1800), redirect: 'error' });
    return response.ok && (await response.text()).includes('<title>一句话建民居</title>');
  } catch {
    return false;
  }
}

if (!await ready()) {
  const args = ['--env-file-if-exists=.env', 'server.js'];
  if (existsSync(new URL('../dist/index.html', import.meta.url))) args.push('--production');
  const server = spawn(process.execPath, args, {
    cwd, env: { ...process.env, PORT: '5173' }, detached: true, windowsHide: true, stdio: 'ignore',
  });
  server.unref();
  const deadline = Date.now() + 15000;
  do {
    await delay(250);
    if (await ready()) process.exit(0);
  } while (server.exitCode === null && Date.now() < deadline);
  console.error('工作台启动失败。请检查 5173 端口是否被占用，或在项目目录运行 npm.cmd run dev 查看错误。');
  process.exitCode = 1;
}
