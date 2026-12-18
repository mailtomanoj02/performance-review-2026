import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { resolve, join } from 'node:path';

const { KokoroTTS } = await import('/Users/manoj/repos/promo-video/node_modules/kokoro-js/dist/kokoro.js');
const ROOT = resolve(import.meta.dirname);
const tmp = join(ROOT, 'vo_tmp');
rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });

const LINES = [
    ['intro', 'Every order in our app makes the same journey. Received. Prepared. Checked. Sent out. Delivered. My twenty twenty-six did too.', 0.7],
    ['received', 'January. The order comes in. Customers were being logged out for no reason. I found the cause, and fixed it, on web and app.', 0.6],
    ['menu', 'Then the kitchen got busy. Menu V four: one menu system for every store, with menus that switch by time of day.', 0.5],
    ['game', 'Predict and Win, a prediction game, live in time for the tournament. And pre-orders that respect the kitchen, so customers only see times that are real.', 0.5],
    ['more', 'A franchise app with its own face. Basket and checkout, merged into one screen. A redesigned wallet. And fourteen smaller features in between.', 0.6],
    ['hidden', 'Behind the pass, the work nobody sees. Storage that saves once instead of twice. Fewer calls at start up. Payment tokens out of the logs. And five app lines building again after the i O S twenty-seven change.', 0.7],
    ['safari', 'Quality check. One Saturday night in October, Safari stopped taking orders. By Sunday morning it was fixed, released, and the cause was on its way out for good.', 0.5],
    ['blockers', 'Seventeen blocker level problems came to me this year. Blank menus. Frozen payments. And a franchise client made stable in five weeks.', 0.7],
    ['grow', 'Then the job grew. By July, I was also the release owner. By August, most of the team\'s code came past me for review.', 0.6],
    ['release', 'Out for delivery. I owned the web releases, on seventy-three days of the year. I made updates reach a single store. And I supported customer apps automation, the pipeline that sends every app to the stores.', 0.6],
    ['others', 'Some of it was not my order at all. Code reviews for twenty-five colleagues. Eight promo films, and two website pages, for marketing.', 0.7],
    ['night', 'And some deliveries happen at night. Thirty-three nights. Nine Saturdays. Six Sundays. On record.', 0.8],
    ['numbers', 'The year in numbers. Two hundred and twenty-two days of work on record. Six hundred and twenty release builds. Four hundred and seventy-three tickets closed.', 0.8],
    ['end', 'Order twenty twenty-six: delivered. Next year, I am ready for a bigger order.', 1.6]
];

const dur = (f) => parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());
const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'fp32', device: 'cpu' });
const sil = (name, d) => execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-t', String(d), '-i', 'anullsrc=r=24000:cl=mono', join(tmp, name)]);

let t = 0.6;
sil('lead.wav', t);
const list = ["file 'lead.wav'"];
const timings = [];
for (const [id, text, pause] of LINES) {
    const audio = await tts.generate(text, { voice: 'bm_george', speed: 1.0 });
    await audio.save(join(tmp, `${id}_raw.wav`));
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', join(tmp, `${id}_raw.wav`), '-af', 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse', join(tmp, `${id}.wav`)]);
    const d = dur(join(tmp, `${id}.wav`));
    timings.push({ id, start: +t.toFixed(2), end: +(t + d).toFixed(2) });
    sil(`${id}_gap.wav`, pause);
    list.push(`file '${id}.wav'`, `file '${id}_gap.wav'`);
    t += d + pause;
}
writeFileSync(join(tmp, 'list.txt'), list.join('\n'));
execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', join(tmp, 'list.txt'),
    '-af', 'highpass=f=70,equalizer=f=140:t=q:w=1.0:g=3,equalizer=f=3200:t=q:w=1.2:g=2,acompressor=threshold=-20dB:ratio=3:attack=5:release=80:makeup=2,loudnorm=I=-15:TP=-1.5:LRA=7',
    '-ar', '48000', join(ROOT, 'vo.wav')]);
const total = +dur(join(ROOT, 'vo.wav')).toFixed(2);
writeFileSync(join(ROOT, 'vo.json'), JSON.stringify({ duration: total, timings }));
rmSync(tmp, { recursive: true, force: true });
console.log(JSON.stringify(timings), total);
