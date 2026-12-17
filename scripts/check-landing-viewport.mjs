import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const port = 9237;
const root = process.cwd();
const profile = join(root, '.edge-qa-profile');
const output = join(root, 'qa-screenshots');
await mkdir(output, { recursive: true });
const browser = spawn(edge, [`--headless=new`, `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', '--disable-extensions', 'about:blank'], { windowsHide: true, stdio: 'ignore' });
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

try {
  let page;
  for (let i = 0; i < 30; i += 1) {
    try {
      const tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      page = tabs.find((tab) => tab.type === 'page');
      if (page) break;
    } catch { /* wait for the browser */ }
    await delay(250);
  }
  if (!page) throw new Error('Edge CDP did not start');
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let seq = 0;
  const pending = new Map();
  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (!message.id || !pending.has(message.id)) return;
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
  };
  const command = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
  await command('Page.enable');
  for (const [name, path] of [['landing', '/'], ['plans', '/planos.html']]) {
    for (const width of [390, 768, 1440]) {
      await command('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 });
      await command('Page.navigate', { url: `http://127.0.0.1:4173${path}` });
      await delay(800);
      const result = await command('Runtime.evaluate', { expression: '(async () => { await document.fonts.ready; return JSON.stringify({width: innerWidth, scrollWidth: document.documentElement.scrollWidth, title: document.title, font: document.fonts.check("800 20px Manrope")}); })()', awaitPromise: true, returnByValue: true });
      const screenshot = await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
      await writeFile(join(output, `${name}-${width}.png`), Buffer.from(screenshot.data, 'base64'));
      console.log(name, width, result.result.value);
    }
  }
  await command('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await command('Page.navigate', { url: 'http://127.0.0.1:4173/' });
  await delay(600);
  for (const [name, expression] of [
    ['problem', "document.getElementById('problema').scrollIntoView()"],
    ['workflow', "document.getElementById('como-funciona').scrollIntoView()"],
    ['product', "document.getElementById('recursos').scrollIntoView()"],
    ['audience', "document.querySelector('.audience').scrollIntoView()"],
    ['footer', "document.querySelector('.site-footer').scrollIntoView()"],
  ]) {
    await command('Runtime.evaluate', { expression });
    await delay(600);
    const screenshot = await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    await writeFile(join(output, `${name}-1440.png`), Buffer.from(screenshot.data, 'base64'));
  }
  socket.close();
} finally {
  browser.kill();
}
