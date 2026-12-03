// Rebuild the Sinhala PDF using the locally installed Chrome. No npm packages required.
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const browser = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const output = path.join(__dirname, 'Ilama-Preschool-System-Flow-SI.pdf');
const previews = path.join(__dirname, '..', '.next', 'system-flow-review');

async function main() {
  if (!fs.existsSync(browser)) throw new Error('Set CHROME_PATH to the installed Chrome executable.');
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ilama-flow-pdf-'));
  const chrome = spawn(browser, ['--headless=new', '--no-sandbox', '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--user-data-dir=' + profile, 'about:blank'], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
  let browserLog = '';
  chrome.stderr.on('data', chunk => { browserLog += chunk; });
  chrome.on('error', error => { browserLog += error.message; });
  const keepAlive = setInterval(() => {}, 1000);
  let ws;
  try {
    let port;
    for (let i = 0; i < 100; i++) {
      const activePort = path.join(profile, 'DevToolsActivePort');
      try {
        if (fs.existsSync(activePort)) {
          const value = fs.readFileSync(activePort, 'utf8').split(/\r?\n/)[0];
          if (/^\d+$/.test(value)) { port = value; break; }
        }
      } catch { /* Chrome can briefly hold the port file open while writing. */ }
      await wait(250);
    }
    if (!port) throw new Error('Chrome did not start its local debugging endpoint.');
    let target;
    for (let i = 0; i < 50; i++) {
      try {
        const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
        target = targets.find(item => item.type === 'page');
        if (target) break;
      } catch { /* The port file can appear before the endpoint is ready. */ }
      await wait(200);
    }
    if (!target) throw new Error('No Chrome page found.');
    const websocketUrl = new URL(target.webSocketDebuggerUrl);
    websocketUrl.hostname = '127.0.0.1';
    ws = new WebSocket(websocketUrl);
    await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = event => reject(new Error(event.message || 'Chrome debugging connection failed.', { cause: event.error })); });
    let serial = 0;
    const pending = new Map();
    ws.onmessage = event => {
      const data = JSON.parse(event.data);
      if (!data.id) return;
      const job = pending.get(data.id);
      if (!job) return;
      pending.delete(data.id);
      clearTimeout(job.timer);
      data.error ? job.reject(new Error(data.error.message)) : job.resolve(data.result);
    };
    ws.onclose = () => {
      for (const job of pending.values()) { clearTimeout(job.timer); job.reject(new Error('Chrome connection closed.')); }
      pending.clear();
    };
    const call = (method, params = {}) => new Promise((resolve, reject) => {
      const id = ++serial;
      const timer = setTimeout(() => { pending.delete(id); reject(new Error(`Timed out: ${method}`)); }, 30000);
      pending.set(id, { resolve, reject, timer });
      ws.send(JSON.stringify({ id, method, params }));
    });
    await call('Page.enable');
    await call('Runtime.enable');
    await call('Emulation.setDeviceMetricsOverride', { width: 1000, height: 1200, deviceScaleFactor: 1, mobile: false });
    await call('Emulation.setEmulatedMedia', { media: 'print' });
    await call('Page.navigate', { url: pathToFileURL(path.join(__dirname, 'system-flow.html')).href });
    let loaded = false;
    for (let i = 0; i < 60; i++) {
      const check = await call('Runtime.evaluate', { expression: 'document.readyState === "complete" && document.querySelectorAll(".page").length === 6', returnByValue: true });
      if (check.result.value) { loaded = true; break; }
      await wait(100);
    }
    if (!loaded) throw new Error('Document did not load completely.');
    await call('Runtime.evaluate', { expression: 'document.fonts.ready.then(() => true)', awaitPromise: true });
    const report = await call('Runtime.evaluate', { expression: `JSON.stringify([...document.querySelectorAll('.page')].map(page => {
      const box = page.getBoundingClientRect(), content = page.querySelector('.content').getBoundingClientRect(), footer = page.querySelector('.footer').getBoundingClientRect();
      return { page: page.id, x: box.x, y: box.y, width: box.width, height: box.height, gapBeforeFooter: Math.round(footer.top - content.bottom), overflowX: page.scrollWidth > page.clientWidth, textLength: page.innerText.length };
    }))`, returnByValue: true });
    const pages = JSON.parse(report.result.value);
    if (pages.some(page => page.gapBeforeFooter < 8 || page.overflowX)) throw new Error('Document layout overflow: ' + JSON.stringify(pages));
    const pdf = await call('Page.printToPDF', { printBackground: true, preferCSSPageSize: true, displayHeaderFooter: false, generateTaggedPDF: true });
    const bytes = Buffer.from(pdf.data, 'base64');
    if (!bytes.subarray(0, 5).equals(Buffer.from('%PDF-'))) throw new Error('Invalid PDF output.');
    const pdfPages = (bytes.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length;
    if (pdfPages !== pages.length) throw new Error(`Unexpected PDF page count: ${pdfPages}`);
    fs.writeFileSync(output, bytes);
    fs.mkdirSync(previews, { recursive: true });
    for (const page of pages) {
      const shot = await call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: page.x, y: page.y, width: page.width, height: page.height, scale: 1 } });
      fs.writeFileSync(path.join(previews, `${page.page}.png`), Buffer.from(shot.data, 'base64'));
    }
    fs.writeFileSync(path.join(previews, 'layout-report.json'), JSON.stringify({ output, bytes: bytes.length, pdfPages, pages }, null, 2));
    console.log(JSON.stringify({ output, bytes: bytes.length, pdfPages, pages }, null, 2));
  } catch (error) {
    if (browserLog) console.error(browserLog.slice(-5000));
    throw error;
  } finally {
    if (ws?.readyState === 1) { ws.send(JSON.stringify({ id: 999999, method: 'Browser.close' })); await wait(200); }
    ws?.close();
    chrome.kill();
    chrome.stderr.destroy();
    chrome.unref();
    clearInterval(keepAlive);
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
