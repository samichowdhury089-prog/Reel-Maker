// Free, offline AI: whisper.cpp turns speech into text, llama.cpp runs the Qwen3 language model.
// Both run on this computer. The models are downloaded once, then nothing leaves the machine.
const fs = require('fs'), net = require('net'), path = require('path'), crypto = require('crypto');
const { spawn } = require('child_process');
const { pipeline } = require('stream/promises');

const DIR = path.join(process.env.REEL_MAKER_DATA || __dirname, 'models');
const LLM = {
  label: 'AI model', file: 'Qwen3-4B-Q4_K_M.gguf', size: 2497280256,
  url: 'https://huggingface.co/Qwen/Qwen3-4B-GGUF/resolve/bc640142c66e1fdd12af0bd68f40445458f3869b/Qwen3-4B-Q4_K_M.gguf',
  sha256: '7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5',
};
const SPEECH = {
  label: 'speech model', file: 'ggml-large-v3-turbo-q5_0.bin', size: 574041195,
  url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-large-v3-turbo-q5_0.bin',
  sha256: '394221709cd5ad1f40c46e6031ca61bce88931e6e088c188294c6d5a55ffa7e2',
};
const IDLE = 3 * 60 * 1000;
let llama = null, idleTimer, downloading = false;

function stop() { clearTimeout(idleTimer); llama?.proc.kill(); llama = null; }
// Frees the model's memory (about 3 GB) a few minutes after the last request.
function touch() { clearTimeout(idleTimer); idleTimer = setTimeout(stop, IDLE); idleTimer.unref(); }

async function download(m, signal, send) {
  const file = path.join(DIR, m.file), part = file + '.part';
  if (fs.existsSync(file)) return;
  if (downloading) throw Error('The AI models are already downloading in another tab.');
  downloading = true;
  try {
    fs.mkdirSync(DIR, { recursive: true });
    let have = fs.existsSync(part) ? fs.statSync(part).size : 0;
    if (have < m.size) {
      const r = await fetch(m.url, { signal, headers: have ? { Range: `bytes=${have}-` } : {} });
      if (!r.ok) throw Error(`Could not download the ${m.label} (${r.status}).`);
      if (r.status !== 206) have = 0;
      let shown = 0;
      await pipeline(r.body, async function* (src) {
        for await (const c of src) {
          have += c.length;
          if (Date.now() - shown > 300) { shown = Date.now(); send({ stage: `First use: downloading the free ${m.label}, ${(have / 1e9).toFixed(2)} of ${(m.size / 1e9).toFixed(2)} GB`, progress: have / m.size }); }
          yield c;
        }
      }, fs.createWriteStream(part, { flags: have ? 'a' : 'w' }), { signal });
    }
    send({ stage: `Checking the ${m.label}` });
    const hash = crypto.createHash('sha256');
    for await (const c of fs.createReadStream(part)) hash.update(c);
    if (hash.digest('hex') !== m.sha256) { fs.rmSync(part); throw Error(`The ${m.label} download was damaged. Try again.`); }
    fs.renameSync(part, file);
  } finally { downloading = false; }
}

const missing = (e, tool, brew) => e.code === 'ENOENT' ? Error(`${tool} is missing. Install it (Mac: brew install ${brew}), then try again.`) : e;

async function startLlama(signal) {
  if (llama) return touch();
  const port = await new Promise((ok, no) => { const s = net.createServer().on('error', no).listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
  const proc = spawn('llama-server', ['-m', path.join(DIR, LLM.file), '--host', '127.0.0.1', '--port', String(port), '-c', '8192', '-np', '1'], { stdio: 'ignore' });
  const me = llama = { proc, port };
  let dead;
  proc.on('error', e => dead = missing(e, 'llama.cpp', 'llama.cpp'));
  proc.on('exit', () => { dead ||= Error('The AI model could not start. Close some apps to free memory, then try again.'); if (llama === me) llama = null; });
  for (let i = 0; i < 480; i++) {
    if (signal.aborted) { stop(); throw Error('Stopped.'); }
    if (dead) { if (llama === me) llama = null; throw dead; }
    try { if ((await fetch(`http://127.0.0.1:${port}/health`)).ok) return touch(); } catch {}
    await new Promise(r => setTimeout(r, 250));
  }
  stop();
  throw Error('The AI model took too long to start.');
}

async function prepare(needs, signal, send) {
  if (needs === 'speech') return download(SPEECH, signal, send);
  await download(LLM, signal, send);
  send({ stage: 'Starting the AI model' });
  await startLlama(signal);
}

async function ask({ system, user, schema }, signal) {
  await startLlama(signal);
  clearTimeout(idleTimer);
  try {
    const r = await fetch(`http://127.0.0.1:${llama.port}/v1/chat/completions`, {
      method: 'POST', signal, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        temperature: 0.3, max_tokens: 3000, chat_template_kwargs: { enable_thinking: false },
        response_format: { type: 'json_schema', json_schema: { name: 'answer', strict: true, schema } },
      }),
    });
    if (!r.ok) throw Error(`The AI model returned an error: ${(await r.text()).slice(0, 200)}`);
    return JSON.parse((await r.json()).choices[0].message.content);
  } finally { touch(); }
}

async function transcribe(wav, signal) {
  await new Promise((ok, no) => {
    let errText = '';
    const p = spawn('whisper-cli', ['-m', path.join(DIR, SPEECH.file), '-f', wav, '-l', 'auto', '-oj', '-of', wav, '-np', '-sns'], { signal, stdio: ['ignore', 'ignore', 'pipe'] });
    p.stderr.on('data', d => errText = (errText + d).slice(-500));
    p.on('error', e => no(missing(e, 'whisper.cpp', 'whisper-cpp')));
    p.on('close', c => c === 0 ? ok() : no(Error('Speech recognition failed: ' + errText.trim())));
  });
  return JSON.parse(fs.readFileSync(wav + '.json', 'utf8')).transcription
    .map(s => ({ start: s.offsets.from / 1000, end: s.offsets.to / 1000, text: s.text.trim() }))
    .filter(s => /[\p{L}\p{N}]/u.test(s.text) && s.end > s.start);
}

module.exports = { prepare, ask, transcribe, stop };
