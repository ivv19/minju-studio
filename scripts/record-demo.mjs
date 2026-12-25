import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rename, rm, rmdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { chromium } from 'playwright';

const url = new URL(process.env.MINJU_URL || 'http://127.0.0.1:5173');
url.searchParams.set('scene', 'single');
const output = resolve(process.argv[2] || 'minju-demo.mp4');
const requireAI = process.env.MINJU_REQUIRE_AI === '1';
const size = { width: 1440, height: 900 };
const fps = 25;
const delay = 1000 / fps;

async function startRecording(page, path) {
  const cdp = await page.context().newCDPSession(page);
  const encoder = spawn(process.env.FFMPEG || 'ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'image2pipe', '-framerate', String(fps), '-vcodec', 'mjpeg', '-i', 'pipe:0',
    '-an', '-c:v', 'libx264', '-preset', 'fast', '-crf', '19',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path,
  ], { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true });
  const finished = new Promise(resolveEncoder => {
    encoder.once('close', code => resolveEncoder(code === 0 ? undefined : new Error(`FFmpeg exited with code ${code}.`)));
    encoder.once('error', resolveEncoder);
  });
  encoder.stdin.on('error', () => {});

  let frame;
  let started;
  let written = 0;
  let cutAt = Infinity;
  function pump() {
    if (!frame || encoder.stdin.destroyed) return;
    const target = Math.floor((Math.min(performance.now(), cutAt) - started) / delay) + 1;
    while (written < target && !encoder.stdin.writableNeedDrain) {
      encoder.stdin.write(frame);
      written += 1;
    }
  }
  cdp.on('Page.screencastFrame', ({ data, sessionId }) => {
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    frame = Buffer.from(data, 'base64');
    started ??= performance.now();
    pump();
  });
  try {
    await cdp.send('Page.startScreencast', {
      format: 'jpeg',
      quality: 94,
      maxWidth: size.width,
      maxHeight: size.height,
      everyNthFrame: 1,
    });
  } catch (error) {
    encoder.kill();
    throw error;
  }
  const timer = setInterval(pump, delay);

  // Keep the start of each request in the edit, then cut long loading intervals.
  async function transition(action, limit) {
    cutAt = performance.now() + limit;
    try {
      await action();
      await ready(page);
    } finally {
      const removed = Math.max(0, performance.now() - cutAt);
      if (started !== undefined) started += removed;
      cutAt = Infinity;
    }
  }
  async function stop() {
    await cdp.send('Page.stopScreencast').catch(() => {});
    clearInterval(timer);
    pump();
    encoder.stdin.end();
    const encoderError = await finished;
    if (encoderError) throw encoderError;
    if (!written) throw new Error('Chromium did not supply any recording frames.');
    return written / fps;
  }
  return { stop, transition };
}

async function ready(page) {
  await page.waitForSelector('.export:enabled, .status.error');
  assert.equal(await page.locator('.status.error').count(), 0, await page.locator('.commands .status').innerText());
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

function button(page, name) {
  return page.getByRole('button', { name, exact: true });
}

async function pointAt(page, target) {
  const box = await target.boundingBox();
  assert.ok(box, 'The requested control is not visible.');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 14 });
  await pause(120);
}

async function sendCommand(page, transition, prompt, expected) {
  const field = page.getByRole('textbox', { name: '描述你想建的建筑' });
  await pointAt(page, field);
  await field.click();
  await field.fill('');
  await field.pressSequentially(requireAI ? `AI：${prompt}` : prompt, { delay: 66 });
  await pause(480);
  const submit = button(page, '生成 / 修改');
  await pointAt(page, submit);
  const [response] = await Promise.all([
    page.waitForResponse(response => new URL(response.url()).pathname === '/api/intent'),
    transition(() => submit.click(), 950),
  ]);
  const result = await response.json();
  assert.equal(result.kind, 'update', result.message || 'The command did not update the building.');
  if (requireAI) assert.ok(['deepseek', 'ai', 'ollama'].includes(result.mode), `The command used mode ${result.mode} instead of AI.`);
  else assert.equal(result.mode, 'local', 'The default recording should use local commands.');
  for (const [key, value] of Object.entries(expected)) assert.equal(result.spec[key], value, `Unexpected ${key} for ${prompt}.`);
  console.log(`${result.mode}: ${prompt} → ${result.message}`);
}

async function orbit(page) {
  const box = await page.locator('canvas').boundingBox();
  assert.ok(box && box.width > 500, 'The 3D canvas is missing or too small to record.');
  const x = box.x + box.width * 0.8;
  const y = box.y + box.height * 0.67;
  await page.mouse.move(x, y, { steps: 12 });
  await page.mouse.down();
  const start = performance.now();
  for (;;) {
    const t = Math.min((performance.now() - start) / 2200, 1);
    const arc = (1 - Math.cos(Math.PI * t)) / 2;
    await page.mouse.move(x - arc * box.height * .157, y + Math.sin(Math.PI * t) * 13);
    if (t === 1) break;
    await pause(8);
  }
  await page.mouse.up();
}

async function verifyDownload(download) {
  assert.match(download.suggestedFilename(), /rain-night-aged-material\.glb$/);
  const glb = await readFile(await download.path());
  assert.equal(glb.subarray(0, 4).toString(), 'glTF');
  const jsonEnd = 20 + glb.readUInt32LE(12);
  const scene = JSON.parse(glb.subarray(20, jsonEnd).toString());
  assert.equal(scene.asset.extras.weather, 'rain');
  assert.equal(scene.asset.extras.time, 'night');
  assert.ok(scene.materials.some(material => material.extensions?.KHR_materials_emissive_strength?.emissiveStrength > 1), 'Expected glowing lanterns or windows.');
  assert.ok(scene.nodes.filter(node => node.mesh !== undefined).length >= 600);
  assert.ok(scene.images?.length && scene.images.every(image => Number.isInteger(image.bufferView)), 'Expected embedded textures.');
  assert.ok(scene.materials.some(material => material.normalTexture && material.pbrMetallicRoughness?.baseColorTexture), 'Expected textured PBR materials.');
  for (const name of ['podium', 'story_01', 'story_02', 'story_03', 'story_04', 'story_05']) {
    assert.ok(scene.nodes.some(node => node.name === name), `Missing ${name} in the downloaded GLB.`);
  }
  console.log(`Verified ${download.suggestedFilename()} (${glb.length} bytes).`);
}

async function demonstrate(page, transition) {
  async function select(name, hold) {
    const target = button(page, name);
    await pointAt(page, target);
    await transition(() => target.click(), 460);
    assert.equal(await target.getAttribute('aria-pressed'), 'true', `${name} was not selected.`);
    await pause(hold);
  }
  await pause(1800);
  await sendCommand(page, transition, '做一栋 6 米宽的徽州民居，下着小雨', { region: 'huizhou', width: 6, door: 'center', weather: 'rain' });
  await pause(1950);
  await select('细节', 1500);
  await select('破旧', 1900);
  await select('立体', 1400);
  await select('晴天', 1500);
  if (requireAI) {
    await sendCommand(page, transition, '在现有面宽基础上增加四分之一，门挪到右边。', { region: 'huizhou', width: 7.5, windows: 2, door: 'right' });
  } else {
    await sendCommand(page, transition, '再加宽 1 米，增加一扇窗', { region: 'huizhou', width: 7, windows: 3, door: 'center' });
  }
  await pause(1650);
  await select('闽南', 1600);
  await page.getByRole('heading', { name: '闽南红砖民居' }).waitFor();
  await select('崭新', 1700);

  await sendCommand(page, transition, '建一座武汉黄鹤楼', { region: 'yellow-crane', width: 30, weather: 'clear', age: 'new' });
  await page.getByRole('heading', { name: '武汉黄鹤楼' }).waitFor();
  await pause(1100);
  await select('微旧', 950);
  await orbit(page);
  await pause(850);
  await select('细节', 2300);
  await select('白模', 1400);
  await select('立体', 1450);
  await select('材质', 1000);
  await select('透视取景', 1450);
  await select('雨天', 1650);
  await select('夜晚', 5000);
  await page.locator('.preview-toolbar[data-view="lens"][data-dark="true"]').waitFor();

  await pointAt(page, button(page, '导出'));
  await button(page, '导出').click();
  const dialog = page.getByRole('dialog', { name: '导出建筑' });
  await dialog.getByRole('radio', { name: /^材质模型/ }).check();
  await pause(1900);
  await pointAt(page, button(page, '下载文件'));
  const download = page.waitForEvent('download');
  await dialog.getByRole('button', { name: '下载文件' }).click();
  await verifyDownload(await download);
  await pause(2000);
}

await mkdir(dirname(output), { recursive: true });
const tempDir = await mkdtemp(join(dirname(output), '.minju-demo-'));
const tempVideo = join(tempDir, 'recording.mp4');
try {
  const browser = await chromium.launch({
    executablePath: process.env.MINJU_CHROMIUM || undefined,
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage({ viewport: size, acceptDownloads: true });
    await page.addInitScript(() => {
      document.addEventListener('DOMContentLoaded', () => {
        const pointer = document.createElement('div');
        pointer.setAttribute('aria-hidden', 'true');
        pointer.style.cssText = 'position:fixed;z-index:2147483647;opacity:0;width:13px;height:13px;border:2px solid white;border-radius:50%;background:#b43f31;box-shadow:0 0 0 1px #661f18;pointer-events:none;transform:translate(-50%,-50%);transition:opacity .18s ease;';
        document.body.append(pointer);
        let hidden;
        document.addEventListener('pointermove', event => {
          const layer = document.querySelector('dialog[open]') || document.body;
          if (pointer.parentElement !== layer) layer.append(pointer);
          clearTimeout(hidden);
          hidden = setTimeout(() => { pointer.style.opacity = 0; }, 470);
          pointer.style.opacity = 1;
          pointer.style.left = `${event.clientX}px`;
          pointer.style.top = `${event.clientY}px`;
        }, true);
      });
    });
    await page.goto(url.href);
    await ready(page);
    await page.evaluate(() => document.fonts.ready);
    const { stop, transition } = await startRecording(page, tempVideo);
    let duration;
    try {
      await demonstrate(page, transition);
    } finally {
      duration = await stop();
    }
    assert.ok(duration >= 30, `Incomplete recording, only ${duration.toFixed(1)} seconds.`);
    await rename(tempVideo, output);
    console.log(`${duration.toFixed(1)} seconds recorded to ${output}`);
  } finally {
    await browser.close();
  }
} finally {
  await rm(tempVideo, { force: true });
  await rmdir(tempDir);
}
