// Local helper for AI Reel Studio: serves the page and fetches YouTube videos with yt-dlp.
// Browsers cannot read YouTube directly, so this has to run on your own computer. The free AI lives in ai.js.
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const { spawn, spawnSync } = require('child_process');
const { pipeline } = require('stream/promises');
const ai = require('./ai');

let PORT = +process.env.PORT || 3000;
const PAGE = path.join(__dirname, 'MarketNova AI Reel Studio.html');
const MAX_BYTES = 2 * 1024 ** 3;
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'reel-studio-'));
const videos = new Map(); // id -> file path, kept until the page has collected the file
let ytdlp;

const works = (cmd, arg) => spawnSync(cmd, [arg], { stdio: 'ignore' }).status === 0;

async function findYtdlp() {
  if (process.env.YTDLP_PATH) return process.env.YTDLP_PATH;
  if (works('yt-dlp', '--version')) return 'yt-dlp';
  const asset = { darwin: 'yt-dlp_macos', win32: 'yt-dlp.exe', linux: process.arch === 'arm64' ? 'yt-dlp_linux_aarch64' : 'yt-dlp_linux' }[process.platform];
  if (!asset) throw Error('Install yt-dlp and make sure it is on your PATH.');
  const file = path.join(process.env.REEL_MAKER_DATA || __dirname, 'bin', asset);
  if (fs.existsSync(file)) return file;
  console.log('First run: downloading yt-dlp (the YouTube downloader)...');
  const get = async name => {
    const r = await fetch('https://github.com/yt-dlp/yt-dlp/releases/latest/download/' + name);
    if (!r.ok) throw Error(`Could not download ${name} (${r.status}).`);
    return Buffer.from(await r.arrayBuffer());
  };
  const [bin, sums] = await Promise.all([get(asset), get('SHA2-256SUMS')]);
  const want = sums.toString().split('\n').map(l => l.trim().split(/\s+/)).find(l => l[1] === asset)?.[0];
  if (crypto.createHash('sha256').update(bin).digest('hex') !== want) throw Error('The yt-dlp download failed its checksum. Try again.');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, bin, { mode: 0o755 });
  return file;
}

function youtubeUrl(text) {
  let u;
  try { u = new URL(/^https?:\/\//i.test(text) ? text : 'https://' + text); } catch { return null; }
  const host = u.hostname.toLowerCase();
  return host === 'youtu.be' || host === 'youtube.com' || host.endsWith('.youtube.com') ? u.href : null;
}

function run(args, signal, onLine) {
  return new Promise((resolve, reject) => {
    const p = spawn(ytdlp, ['--ignore-config', '--no-playlist', '--js-runtimes', 'node:' + process.execPath, ...args], { signal });
    let out = '', errText = '', rest = '';
    p.stdout.setEncoding('utf8').on('data', d => {
      if (!onLine) return void (out += d);
      const lines = (rest + d).split('\n');
      rest = lines.pop();
      lines.forEach(onLine);
    });
    p.stderr.setEncoding('utf8').on('data', d => errText += d);
    p.on('error', reject);
    p.on('close', code => {
      if (code === 0) return resolve(out);
      const line = errText.split('\n').filter(l => l.startsWith('ERROR:')).pop();
      reject(Error(line ? line.replace(/^ERROR:\s*(\[[^\]]+\]\s*\S+:\s*)?/, '') : 'yt-dlp could not read this video.'));
    });
  });
}

// YouTube's own subtitles double as a free transcript. Returns null when there are none.
async function transcript(info, signal) {
  const lang = (info.language || 'en').split('-')[0];
  const own = info.subtitles || {}, auto = info.automatic_captions || {};
  const ownKey = Object.keys(own).find(k => k === lang || k.startsWith(lang + '-'));
  const url = (own[ownKey] || auto[lang + '-orig'] || auto[lang] || []).find(f => f.ext === 'json3')?.url;
  if (!url) return null;
  try {
    const r = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) });
    if (!r.ok) return null;
    const lines = ((await r.json()).events || []).map(e => ({
      start: e.tStartMs / 1000,
      end: (e.tStartMs + (e.dDurationMs || 0)) / 1000,
      text: (e.segs || []).map(s => s.utf8 || '').join('').replace(/\s+/g, ' ').trim(),
    })).filter(l => l.text && l.end > l.start);
    lines.forEach((l, i) => { if (lines[i + 1]) l.end = Math.min(l.end, lines[i + 1].start); });
    const good = lines.filter(l => l.end > l.start);
    return good.length ? good : null;
  } catch { return null; }
}

async function readJson(req) {
  const parts = [];
  for await (const chunk of req) parts.push(chunk);
  try { return JSON.parse(Buffer.concat(parts).toString()) || {}; } catch { return {}; }
}

// Every AI call answers with JSON lines: any number of progress lines, then a result or an error.
async function aiCall(kind, req, res) {
  const abort = new AbortController(), wav = path.join(TMP, crypto.randomUUID() + '.wav');
  res.on('close', () => { if (!res.writableFinished) abort.abort(); });
  const send = o => { if (!abort.signal.aborted) res.write(JSON.stringify(o) + '\n'); };
  try {
    let result = true;
    if (kind === 'transcribe') {
      await pipeline(req, fs.createWriteStream(wav));
      res.writeHead(200, { 'Content-Type': 'application/x-ndjson' });
      result = await ai.transcribe(wav, abort.signal);
    } else {
      const body = await readJson(req);
      res.writeHead(200, { 'Content-Type': 'application/x-ndjson' });
      if (kind === 'ask') result = await ai.ask(body, abort.signal);
      else await ai.prepare(body.needs, abort.signal, send);
    }
    send({ result });
  } catch (e) { send({ error: e.message }); }
  for (const f of [wav, wav + '.json']) fs.rmSync(f, { force: true });
  res.end();
}

async function youtube(req, res) {
  const ask = await readJson(req);
  const abort = new AbortController();
  res.on('close', () => { if (!res.writableFinished) abort.abort(); });
  res.writeHead(200, { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store' });
  const send = o => res.write(JSON.stringify(o) + '\n');
  const id = crypto.randomUUID(), clean = () => {
    for (const f of fs.readdirSync(TMP)) if (f.startsWith(id)) fs.rmSync(path.join(TMP, f), { force: true });
  };
  try {
    const url = youtubeUrl(String(ask.url || '').trim());
    if (!url) throw Error('Paste a YouTube link, for example https://www.youtube.com/watch?v=...');
    send({ stage: 'Reading the YouTube video' });
    const json = await run(['-J', '--', url], abort.signal), info = JSON.parse(json);
    if (info._type === 'playlist') throw Error('That link is a playlist or channel. Paste the link of a single video.');
    if (info.is_live) throw Error('This video is still live. Try again when the stream has ended.');
    fs.writeFileSync(path.join(TMP, id + '.json'), json);
    const text = transcript(info, abort.signal);
    let part = 0, last = 1;
    await run(['--load-info-json', path.join(TMP, id + '.json'), '-f', 'bv[vcodec^=avc1]+ba[ext=m4a]/b[ext=mp4]',
      '-S', 'res:' + (ask.quality === 1080 ? 1080 : 720), '--merge-output-format', 'mp4', '--max-filesize', String(MAX_BYTES),
      '--newline', '--progress', '--progress-template', 'download:P %(progress._percent_str)s', '-o', path.join(TMP, id + '.%(ext)s')],
      abort.signal, line => {
        const m = /^P\s+([\d.]+)%/.exec(line);
        if (!m) return;
        const p = m[1] / 100;
        if (p < last) part++;
        last = p;
        send({ stage: part > 1 ? 'Downloading audio' : 'Downloading video', progress: p });
      });
    const file = path.join(TMP, id + '.mp4');
    if (!fs.existsSync(file)) throw Error('This video is too large (over 2 GB) or has no MP4 version.');
    videos.set(id, file);
    send({ result: { id, title: info.title || 'YouTube video', transcript: await text } });
  } catch (e) {
    clean();
    if (!abort.signal.aborted) send({ error: e.message });
  }
  fs.rmSync(path.join(TMP, id + '.json'), { force: true });
  res.end();
  if (abort.signal.aborted) { videos.delete(id); clean(); }
}

// The page needs Chrome or Edge, so try those before the default browser.
function openBrowser() {
  if (!process.env.OPEN_BROWSER) return;
  const url = `http://localhost:${PORT}`;
  const chrome = ['ProgramFiles', 'ProgramFiles(x86)', 'LocalAppData'].some(d => process.env[d] && fs.existsSync(path.join(process.env[d], 'Google/Chrome/Application/chrome.exe')));
  const tries = process.platform === 'darwin' ? [['open', '-a', 'Google Chrome', url], ['open', '-a', 'Microsoft Edge', url], ['open', url]]
    : process.platform === 'win32' ? [['cmd', '/c', 'start', chrome ? 'chrome' : 'msedge', url]]
    : [['xdg-open', url]];
  tries.some(([cmd, ...args]) => spawnSync(cmd, args, { stdio: 'ignore', windowsHide: true }).status === 0);
}

const server = http.createServer((req, res) => {
  const fail = (code, text) => res.writeHead(code, { 'Content-Type': 'text/plain' }).end(text);
  // Only this computer's own page may use the server.
  const host = req.headers.host, origin = req.headers.origin;
  if (![`localhost:${PORT}`, `127.0.0.1:${PORT}`].includes(host) || (origin && origin !== 'http://' + host)) return fail(403, 'Forbidden');
  const { pathname } = new URL(req.url, 'http://localhost');
  if (req.method === 'GET' && pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    return fs.createReadStream(PAGE).pipe(res);
  }
  if (req.method === 'POST' && pathname === '/api/youtube') return youtube(req, res);
  const kind = req.method === 'POST' && /^\/api\/ai\/(prepare|ask|transcribe)$/.exec(pathname)?.[1];
  if (kind) return aiCall(kind, req, res).catch(() => res.destroy());
  const id = req.method === 'GET' && /^\/api\/video\/([\w-]+)$/.exec(pathname)?.[1], file = videos.get(id);
  if (file) {
    videos.delete(id);
    res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Length': fs.statSync(file).size, 'Cache-Control': 'no-store' });
    res.on('close', () => fs.rmSync(file, { force: true }));
    return fs.createReadStream(file).pipe(res);
  }
  fail(404, 'Not found');
});

process.on('exit', () => { ai.stop(); fs.rmSync(TMP, { recursive: true, force: true }); });
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit());

(async () => {
  if (!works('ffmpeg', '-version')) throw Error('ffmpeg is missing. Use the "Start on Mac" or "Start on Windows" file, or install it first (Mac: brew install ffmpeg).');
  ytdlp = await findYtdlp();
  for (const last = PORT + 10; ; PORT++) {
    const e = await new Promise(done => server.once('error', done).listen(PORT, '127.0.0.1', () => done()));
    if (!e) break;
    if (e.code !== 'EADDRINUSE' || PORT === last) throw e;
    // Started twice? Then just show the copy that is already running.
    const page = await fetch(`http://localhost:${PORT}/`, { signal: AbortSignal.timeout(3000) }).then(r => r.text()).catch(() => '');
    if (page.includes('<title>AI Reel Studio</title>')) { console.log(`Reel Maker is already running: http://localhost:${PORT}`); return openBrowser(); }
  }
  server.removeAllListeners('error');
  server.on('error', e => console.error(e.message));
  console.log(`AI Reel Studio is ready: http://localhost:${PORT}`);
  openBrowser();
})().catch(e => { console.error(e.message); process.exit(1); });
