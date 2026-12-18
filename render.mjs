import { mkdir, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire('/Users/manoj/repos/promo-video/');
const { chromium } = require('playwright-core');

const ROOT = resolve(import.meta.dirname);
const FPS = 30;
const only = process.argv.slice(2).map(Number).filter((n) => !Number.isNaN(n));
const browser = await chromium.connectOverCDP('http://127.0.0.1:9333');
const page = await browser.contexts()[0].newPage();
await page.setViewportSize({ width: 1920, height: 1080 });
page.on('pageerror', (e) => console.error('[page]', e.message));
await page.goto('http://127.0.0.1:8765/film.html?render=1');
await page.waitForFunction(() => window.ready === true, null, { timeout: 30000 });
const duration = await page.evaluate(() => window.DURATION);
const stage = page.locator('#stage');

if (only.length) {
    await mkdir(join(ROOT, 'stills'), { recursive: true });
    for (const t of only) {
        await page.evaluate((x) => window.renderAt(x), t);
        await stage.screenshot({ path: join(ROOT, `stills/${t.toFixed(1)}.jpg`), type: 'jpeg', quality: 70 });
    }
    console.log('stills done', duration);
} else {
    const dir = join(ROOT, 'frames');
    await rm(dir, { recursive: true, force: true });
    await mkdir(dir, { recursive: true });
    const total = Math.round(duration * FPS);
    for (let f = 0; f < total; f++) {
        await page.evaluate((x) => window.renderAt(x), f / FPS);
        await stage.screenshot({ path: join(dir, `${String(f).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 93 });
    }
    execFileSync('ffmpeg', [
        '-y', '-v', 'error', '-framerate', String(FPS), '-i', join(dir, '%04d.jpg'),
        '-i', join(ROOT, 'vo.wav'),
        '-stream_loop', '-1', '-i', '/Users/manoj/repos/promo-video/music/Carefree.mp3',
        '-filter_complex',
        `[1:a]atempo=1.1,apad[v];[2:a]atrim=0:${duration},volume=0.13,afade=t=in:d=1.5,afade=t=out:st=${duration - 3}:d=3[m];[v][m]amix=inputs=2:duration=shortest:normalize=0[a]`,
        '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'medium',
        '-c:a', 'aac', '-b:a', '192k', '-t', String(duration), '-movflags', '+faststart', join(ROOT, 'manoj-2026-review.mp4')
    ]);
    await rm(dir, { recursive: true, force: true });
    console.log('video done', duration);
}
await page.close();
await browser.close();
