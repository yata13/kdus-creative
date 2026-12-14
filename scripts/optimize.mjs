// Make small web copies of your photos and videos. Safe to run again.
//
//   npm run optimize                 only new or changed files
//   npm run optimize -- --force      redo everything
//   npm run optimize -- --prune      also delete web files that are no longer used
//
// It READS from the folder in scripts/media.config.json ("source").
// It WRITES only into public/media/ and src/data/media.json.
// Your original files are never changed or moved.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import sharp from 'sharp';
import { probeVideo } from './lib/mp4.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const flags = new Set(process.argv.slice(2));
const FORCE = flags.has('--force');
const PRUNE = flags.has('--prune');

const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'media.config.json'), 'utf8'));
const SOURCE = path.resolve(ROOT, cfg.source);
const PUBLIC = path.join(ROOT, 'public');
const OUT = path.join(PUBLIC, 'media');
const OUT_PHOTO = path.join(OUT, 'photo');
const OUT_VIDEO = path.join(OUT, 'video');
const OUT_TIKTOK = path.join(OUT, 'tiktok');
const TT_CACHE = path.join(ROOT, 'scripts', '.tiktok-cache.json');
const CATEGORIES = ['wedding', 'shimgilina', 'christening', 'graduation', 'school', 'events']; // same as src/categories.ts
const PHOTO_WIDTHS = cfg.photoWidths ?? [480, 960, 1600];
const POSTER_WIDTHS = [480, 960];
const MAX_MB = cfg.maxVideoMB ?? 15;

const PHOTO_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.tif', '.tiff']);
const VIDEO_EXT = new Set(['.mp4', '.mov', '.m4v']);

const problems = [];
const warnings = [];
const posix = (p) => p.split(path.sep).join('/');
const kb = (n) => `${Math.round(n / 1024)} KB`;
const mb = (n) => `${(n / 1048576).toFixed(1)} MB`;
const fresh = (out, src) => fs.existsSync(out) && fs.statSync(out).mtimeMs >= fs.statSync(src).mtimeMs;

function slug(text) {
  const s = text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28).replace(/-+$/g, '');
  return s || crypto.createHash('sha1').update(text).digest('hex').slice(0, 6);
}

/** 480, 960, 1600 - but never bigger than the original. */
function pickWidths(srcW, widths = PHOTO_WIDTHS) {
  const cap = Math.max(...widths);
  const list = widths.filter((w) => w <= srcW);
  const top = list.length ? Math.max(...list) : 0;
  if (srcW < cap && srcW > top * 1.15) list.push(srcW); // original sits between two sizes: keep it
  return list.sort((a, b) => a - b);
}

// ---------- find ffmpeg ----------
function runs(cmd) {
  const r = spawnSync(cmd, ['-version'], { stdio: 'ignore' });
  return r.status === 0;
}
function findTools() {
  const exe = (n) => (process.platform === 'win32' ? `${n}.exe` : n);
  const candidates = [];
  if (process.env.FFMPEG_PATH) candidates.push(process.env.FFMPEG_PATH);
  candidates.push('ffmpeg');
  const local = process.env.LOCALAPPDATA;
  if (local) {
    // winget puts it here. An old terminal may not know the new PATH yet.
    candidates.push(path.join(local, 'Microsoft', 'WinGet', 'Links', exe('ffmpeg')));
    const pk = path.join(local, 'Microsoft', 'WinGet', 'Packages');
    if (fs.existsSync(pk)) {
      for (const d of fs.readdirSync(pk)) {
        if (!/ffmpeg/i.test(d)) continue;
        const stack = [path.join(pk, d)];
        for (let depth = 0; stack.length && depth < 400; depth++) {
          const dir = stack.pop();
          let ents = [];
          try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { continue; }
          for (const e of ents) {
            if (e.isDirectory()) stack.push(path.join(dir, e.name));
            else if (e.name.toLowerCase() === exe('ffmpeg')) candidates.push(path.join(dir, e.name));
          }
        }
      }
    }
  }
  for (const c of candidates) {
    if (runs(c)) {
      const probe = c.replace(/ffmpeg(\.exe)?$/i, (m) => m.replace('ffmpeg', 'ffprobe'));
      return { ffmpeg: c, ffprobe: runs(probe) ? probe : null };
    }
  }
  return null;
}

// ---------- read the list of files to use ----------
function categoryFor(src) {
  const keys = Object.keys(cfg.folderCategories ?? {}).sort((a, b) => b.length - a.length);
  const hit = keys.find((k) => src.startsWith(k + '/'));
  return hit ? cfg.folderCategories[hit] : null;
}
function readList() {
  const used = new Set();
  const list = [];
  const push = (entry) => {
    const e = typeof entry === 'string' ? { src: entry } : { ...entry };
    const abs = path.join(SOURCE, e.src);
    if (!fs.existsSync(abs)) { problems.push(`File not found: ${e.src}`); return; }
    const ext = path.extname(abs).toLowerCase();
    const type = PHOTO_EXT.has(ext) ? 'photo' : VIDEO_EXT.has(ext) ? 'video' : null;
    if (!type) { problems.push(`Not a photo or video: ${e.src}`); return; }
    const category = e.category ?? categoryFor(e.src);
    if (!category) {
      problems.push(`Which category is "${e.src}"? Add its folder to "folderCategories" in scripts/media.config.json.`);
      return;
    }
    let id = e.id ?? `${category}-${slug(path.basename(abs, ext))}`;
    for (let n = 2; used.has(id); n++) id = `${e.id ?? `${category}-${slug(path.basename(abs, ext))}`}-${n}`;
    used.add(id);
    list.push({ id, src: e.src, abs, type, category, order: list.length + 1 });
  };
  for (const entry of cfg.include ?? []) {
    if (typeof entry === 'object' && entry.tiktok) {
      // { "tiktok": "https://www.tiktok.com/@name/video/123...", "category": "wedding" }
      if (!CATEGORIES.includes(entry.category)) {
        problems.push(`Which category is this TikTok? Add "category" (${CATEGORIES.join(', ')}): ${entry.tiktok}`);
        continue;
      }
      list.push({ type: 'tiktok', url: String(entry.tiktok).trim(), category: entry.category, cover: entry.cover, src: entry.tiktok, order: list.length + 1 });
      continue;
    }
    const src = typeof entry === 'string' ? entry : entry.src;
    if (src.endsWith('/*')) {
      const dir = src.slice(0, -2);
      const full = path.join(SOURCE, dir);
      if (!fs.existsSync(full)) { problems.push(`Folder not found: ${dir}`); continue; }
      for (const name of fs.readdirSync(full).sort()) {
        const ext = path.extname(name).toLowerCase();
        if (PHOTO_EXT.has(ext) || VIDEO_EXT.has(ext)) push({ ...(typeof entry === 'object' ? entry : {}), src: `${dir}/${name}`, id: undefined });
      }
    } else push(entry);
  }
  return list;
}

// ---------- photos ----------
async function doPhoto(it) {
  const meta = await sharp(it.abs, { failOn: 'none' }).metadata();
  let w = meta.width, h = meta.height;
  if (meta.orientation && meta.orientation >= 5) [w, h] = [h, w];
  const widths = pickWidths(w);
  const files = widths.map((x) => ({ x, file: path.join(OUT_PHOTO, `${it.id}-${x}.webp`) }));
  const needed = FORCE || files.some((f) => !fresh(f.file, it.abs));
  if (needed) {
    for (const f of files) {
      // .rotate() turns the photo upright. No withMetadata(), so EXIF and GPS are removed.
      await sharp(it.abs, { failOn: 'none' })
        .rotate()
        .resize({ width: f.x, withoutEnlargement: true })
        .webp({ quality: cfg.photoQuality ?? 75 })
        .toFile(f.file);
    }
  }
  const top = widths[widths.length - 1];
  const mid = [...widths].reverse().find((x) => x <= 960) ?? widths[0];
  return {
    changed: needed,
    entry: {
      id: it.id, category: it.category, type: 'photo',
      width: top, height: Math.round((top * h) / w),
      orientation: w > h ? 'landscape' : w < h ? 'portrait' : 'square',
      srcset: files.map((f) => `${URL_PATH('photo', `${it.id}-${f.x}.webp`)} ${f.x}w`).join(', '),
      src: URL_PATH('photo', `${it.id}-${mid}.webp`),
      poster: null,
      order: it.order,
    },
  };
}
const URL_PATH = (kind, name) => `/media/${kind}/${name}`;

// ---------- videos ----------
function fpsOf(tools, input) {
  if (!tools.ffprobe) return 0;
  const r = spawnSync(tools.ffprobe, ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate', '-of', 'csv=p=0', input], { encoding: 'utf8' });
  const [a, b] = String(r.stdout ?? '').trim().split('/').map(Number);
  return a && b ? a / b : a || 0;
}
function encode(tools, input, output, crf, capFps) {
  const maxH = cfg.videoMaxHeight ?? 720;
  // landscape: height max 720. vertical: width max 720 (so it stays vertical).
  const vf = `scale=w='if(gt(iw,ih),-2,min(${maxH},iw))':h='if(gt(iw,ih),min(${maxH},ih),-2)'`;
  const args = [
    '-y', '-hide_banner', '-loglevel', 'error', '-i', input,
    '-map', '0:v:0', '-map', '0:a:0?', '-map_metadata', '-1',
    '-vf', vf,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', String(crf), '-pix_fmt', 'yuv420p', '-profile:v', 'high',
    ...(capFps ? ['-r', '30'] : []),
    '-c:a', 'aac', '-b:a', '128k', '-ac', '2',
    '-movflags', '+faststart',
    output,
  ];
  const r = spawnSync(tools.ffmpeg, args, { stdio: ['ignore', 'inherit', 'inherit'] });
  return r.status === 0;
}
function grabFrame(tools, mp4, at) {
  const r = spawnSync(tools.ffmpeg, ['-hide_banner', '-loglevel', 'error', '-ss', String(at), '-i', mp4, '-frames:v', '1', '-f', 'image2pipe', '-vcodec', 'png', 'pipe:1'], { maxBuffer: 1 << 27 });
  return r.status === 0 && r.stdout?.length ? r.stdout : null;
}

async function doVideo(it, tools) {
  const mp4 = path.join(OUT_VIDEO, `${it.id}.mp4`);
  let changed = false;
  if (tools && (FORCE || !fresh(mp4, it.abs))) {
    const t0 = Date.now();
    const capFps = fpsOf(tools, it.abs) > 30.5;
    let crf = cfg.videoCrf ?? 28;
    const tmp = path.join(OUT_VIDEO, `${it.id}.tmp.mp4`);
    let ok = false;
    for (;;) {
      process.stdout.write(`  video ${it.id} (crf ${crf}) ... `);
      ok = encode(tools, it.abs, tmp, crf, capFps);
      if (!ok) { console.log('FAILED'); break; }
      const size = fs.statSync(tmp).size;
      console.log(`${mb(size)} in ${Math.round((Date.now() - t0) / 1000)}s`);
      if (size <= MAX_MB * 1048576 || crf >= 36) break;
      crf += 3; // too big: try a little smaller
    }
    if (ok) { fs.renameSync(tmp, mp4); changed = true; }
    else { if (fs.existsSync(tmp)) fs.rmSync(tmp); problems.push(`Could not make a video from ${it.src}`); }
  }
  if (!fs.existsSync(mp4)) return null;

  const info = probeVideo(mp4);
  if (!info) { problems.push(`Could not read ${it.id}.mp4`); return null; }
  const size = fs.statSync(mp4).size;
  if (size > MAX_MB * 1048576) warnings.push(`${it.id}.mp4 is ${mb(size)} (more than ${MAX_MB} MB).`);

  const pw = pickWidths(info.width, POSTER_WIDTHS);
  const posterFiles = pw.map((x) => ({ x, file: path.join(OUT_VIDEO, `${it.id}-poster-${x}.webp`) }));
  if (tools && (changed || FORCE || posterFiles.some((p) => !fs.existsSync(p.file)))) {
    const png = grabFrame(tools, mp4, info.duration > 1.5 ? 1 : 0);
    if (png) {
      for (const p of posterFiles) await sharp(png).resize({ width: p.x, withoutEnlargement: true }).webp({ quality: cfg.photoQuality ?? 75 }).toFile(p.file);
      changed = true;
    } else problems.push(`Could not make a poster for ${it.id}`);
  }
  const havePosters = posterFiles.filter((p) => fs.existsSync(p.file));
  const bestPoster = [...havePosters].reverse().find((p) => p.x <= 960) ?? havePosters[0];
  return {
    changed,
    bytes: size,
    entry: {
      id: it.id, category: it.category, type: 'video',
      width: info.width, height: info.height,
      orientation: info.width > info.height ? 'landscape' : info.width < info.height ? 'portrait' : 'square',
      srcset: havePosters.map((p) => `${URL_PATH('video', path.basename(p.file))} ${p.x}w`).join(', '),
      src: URL_PATH('video', `${it.id}.mp4`),
      poster: bestPoster ? URL_PATH('video', path.basename(bestPoster.file)) : null,
      order: it.order,
      duration: Math.round(info.duration * 10) / 10,
    },
  };
}

// ---------- TikTok links ----------
// We do NOT download the video. We keep a small cover picture (so the page is fast)
// and the video number. The video plays from TikTok when someone taps it.
let ttCache = {};
try { ttCache = JSON.parse(fs.readFileSync(TT_CACHE, 'utf8')); } catch { /* first run */ }
const ttSeen = new Set();

const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
/** Remove the tracking part (?_r=1&_t=...) that TikTok adds when you share a link. */
const cleanLink = (u) => {
  try {
    const x = new URL(u);
    if (/\/video\/\d+/.test(x.pathname)) { x.search = ''; x.hash = ''; }
    return x.toString();
  } catch { return u; }
};
const unescapeJson = (s) => { try { return JSON.parse(`"${s}"`); } catch { return s; } };

/** The cover picture link and caption, from the video page itself. Returns null if TikTok changed its page. */
async function readTiktokPage(url, videoId) {
  const res = await fetch(url, { signal: AbortSignal.timeout(25000), headers: { 'user-agent': BROWSER_UA, 'accept-language': 'en-US,en;q=0.9' } });
  if (!res.ok) throw new Error(`the video page answered ${res.status}`);
  const html = await res.text();
  const at = html.indexOf(`"video":{"id":"${videoId}"`);
  if (at < 0) return null;
  const seg = html.slice(at, at + 3000);
  // "cover" is the one shown on the TikTok profile. "originCover" is just an early frame, often dull.
  const cover = seg.match(/"cover":"([^"]+)"/)?.[1] ?? seg.match(/"originCover":"([^"]+)"/)?.[1];
  const desc = html.slice(Math.max(0, at - 4000), at).match(/"desc":"([^"]*)"(?!.*"desc":")/s)?.[1];
  return { cover: cover ? unescapeJson(cover) : null, title: desc ? unescapeJson(desc) : '' };
}

/** Save the video file itself, so it plays on OUR page with the phone's own player (no TikTok app). */
async function saveTiktokVideo(url, out) {
  const page = await fetch(url, { signal: AbortSignal.timeout(25000), headers: { 'user-agent': BROWSER_UA, 'accept-language': 'en-US,en;q=0.9' } });
  if (!page.ok) throw new Error(`the video page answered ${page.status}`);
  const cookie = page.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  const html = await page.text();
  const json = html.match(/<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/)?.[1];
  const video = json ? JSON.parse(json).__DEFAULT_SCOPE__?.['webapp.video-detail']?.itemInfo?.itemStruct?.video : null;
  // H.264 plays on every phone. Take the best one that stays under the size limit.
  const choices = (video?.bitrateInfo ?? [])
    .filter((b) => /h264/i.test(b.CodecType))
    .map((b) => ({ urls: b.PlayAddr?.UrlList ?? [], size: Number(b.PlayAddr?.DataSize ?? 0) }))
    .sort((a, b) => b.size - a.size);
  const best = choices.find((c) => c.size <= MAX_MB * 1048576) ?? choices.at(-1);
  if (!best) throw new Error('no H.264 video found (TikTok may have changed its page)');
  let problem = 'no address';
  for (const address of best.urls) {
    try {
      const res = await fetch(address, { signal: AbortSignal.timeout(180000), headers: { 'user-agent': BROWSER_UA, referer: 'https://www.tiktok.com/', cookie } });
      if (!res.ok) { problem = `answered ${res.status}`; continue; }
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.subarray(4, 8).toString() !== 'ftyp') { problem = 'what came back is not a video'; continue; }
      fs.writeFileSync(`${out}.part`, buf);
      fs.renameSync(`${out}.part`, out);
      return;
    } catch (err) { problem = err.message; }
  }
  throw new Error(`download failed: ${problem}`);
}

async function doTiktok(it) {
  const files = (m) => m.widths.map((x) => ({ x, file: path.join(OUT_TIKTOK, `${m.videoId}-${x}.webp`) }));
  const key = `${it.url}|${it.cover ?? ''}`;
  let meta = ttCache[key];
  let changed = false;

  if (FORCE || !meta || !files(meta).every((f) => fs.existsSync(f.file))) {
    // 1) Ask TikTok (public oEmbed) which video this is, and if it is allowed to play on other sites.
    const res = await fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(it.url)}`, { signal: AbortSignal.timeout(20000), headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error(`TikTok answered ${res.status}. Is the video public, and does the link still work?`);
    const j = await res.json();
    if (j.type !== 'video') throw new Error('this link is not a single video (it must look like tiktok.com/@name/video/123...)');
    const videoId = String(j.embed_product_id ?? it.url.match(/\/video\/(\d{8,})/)?.[1] ?? '');
    if (!/^\d{8,}$/.test(videoId)) throw new Error('could not find the video number');
    meta = { videoId, width: 576, height: 1024, widths: [], title: '' };

    // 2) The cover picture: your own file ("cover" in the config), or the one TikTok shows for the video.
    try {
      let buf;
      if (it.cover) {
        const abs = path.join(SOURCE, it.cover);
        if (!fs.existsSync(abs)) throw new Error(`cover file not found: ${it.cover}`);
        buf = fs.readFileSync(abs);
      } else {
        const page = await readTiktokPage(it.url, videoId);
        if (!page?.cover) throw new Error('TikTok page has no cover picture (its page may have changed)');
        meta.title = page.title;
        const img = await fetch(page.cover, { signal: AbortSignal.timeout(20000) });
        if (!img.ok) throw new Error(`cover picture answered ${img.status}`);
        buf = Buffer.from(await img.arrayBuffer());
      }
      const m = await sharp(buf, { failOn: 'none' }).rotate().metadata();
      const [w, h] = m.orientation && m.orientation >= 5 ? [m.height, m.width] : [m.width, m.height];
      meta.width = w; meta.height = h;
      meta.widths = pickWidths(w, POSTER_WIDTHS);
      for (const f of files(meta)) {
        await sharp(buf, { failOn: 'none' }).rotate().resize({ width: f.x, withoutEnlargement: true }).webp({ quality: cfg.photoQuality ?? 75 }).toFile(f.file);
      }
    } catch (err) {
      warnings.push(`No cover picture for ${it.url} (${err.message}). It shows as a black tile. Put a screenshot in your source folder and set "cover" for this entry.`);
      meta.widths = [];
    }
    ttCache[key] = meta;
    changed = true;
  }

  if (ttSeen.has(meta.videoId)) { warnings.push(`This TikTok is listed twice. The second one is skipped: ${it.url}`); return null; }
  ttSeen.add(meta.videoId);

  // 3) The video file. With it, the video plays on our page. Without it, TikTok's own player is used.
  const mp4Name = `tt-${meta.videoId}.mp4`;
  const mp4 = path.join(OUT_VIDEO, mp4Name);
  if (cfg.saveTiktokVideos && (FORCE || !fs.existsSync(mp4))) {
    try {
      await saveTiktokVideo(it.url, mp4);
      changed = true;
    } catch (err) {
      warnings.push(`Could not save the video for ${it.url} (${err.message}). For now it uses TikTok's player, which can send people to the TikTok app.`);
    }
  }
  const info = fs.existsSync(mp4) ? probeVideo(mp4) : null;
  const [width, height] = info ? [info.width, info.height] : [meta.width, meta.height];

  const have = files(meta);
  const best = [...have].reverse().find((f) => f.x <= 960) ?? have[0];
  const url = (f) => URL_PATH('tiktok', path.basename(f.file));
  const cover = best ? url(best) : null;
  return {
    changed,
    bytes: info ? fs.statSync(mp4).size : 0,
    entry: {
      id: `${it.category}-tt-${meta.videoId}`, category: it.category, type: info ? 'video' : 'tiktok', tiktok: meta.videoId, link: cleanLink(it.url),
      width, height,
      orientation: width > height ? 'landscape' : width < height ? 'portrait' : 'square',
      srcset: have.map((f) => `${url(f)} ${f.x}w`).join(', '),
      src: info ? URL_PATH('video', mp4Name) : (cover ?? ''),
      poster: cover,
      order: it.order,
      ...(info ? { duration: Math.round(info.duration * 10) / 10 } : {}),
    },
  };
}

// ---------- logo, favicon, share image ----------
async function doBrand() {
  const logoAbs = path.join(SOURCE, cfg.logo);
  if (!fs.existsSync(logoAbs)) { problems.push(`Logo not found: ${cfg.logo}`); return null; }
  const logoOut = path.join(OUT, 'logo-240.webp');
  const trimmed = await sharp(logoAbs).trim().png().toBuffer();
  const meta = await sharp(trimmed).metadata();
  const h240 = Math.round((240 * meta.height) / meta.width);
  const stale = FORCE || !fresh(logoOut, logoAbs);
  if (stale) await sharp(trimmed).resize({ width: 240 }).webp({ quality: 90, alphaQuality: 100 }).toFile(logoOut);

  const mark = (w) => sharp(trimmed).resize({ width: w }).png().toBuffer();
  const favicon = path.join(PUBLIC, 'favicon.png');
  const touch = path.join(PUBLIC, 'apple-touch-icon.png');
  const og = path.join(PUBLIC, 'og.jpg');
  if (stale || !fs.existsSync(favicon)) {
    const s = 96;
    const circle = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}"><circle cx="${s / 2}" cy="${s / 2}" r="${s / 2}" fill="#0A0A0A"/></svg>`);
    await sharp(circle).composite([{ input: await mark(Math.round(s * 0.64)), gravity: 'center' }]).png().toFile(favicon);
    await sharp({ create: { width: 180, height: 180, channels: 4, background: '#0A0A0A' } })
      .composite([{ input: await mark(124), gravity: 'center' }]).png().toFile(touch);
  }
  const ogSrc = (cfg.ogPhotos ?? []).map((p) => path.join(SOURCE, p)).filter((p) => fs.existsSync(p));
  if (ogSrc.length && (stale || !fs.existsSync(og))) {
    const left = await sharp({ create: { width: 480, height: 630, channels: 4, background: '#0A0A0A' } })
      .composite([{ input: await mark(320), gravity: 'center' }]).png().toBuffer();
    const parts = [{ input: left, left: 0, top: 0 }];
    const slotW = Math.floor(720 / ogSrc.slice(0, 2).length);
    let x = 480;
    for (const p of ogSrc.slice(0, 2)) {
      const buf = await sharp(p, { failOn: 'none' }).rotate().resize(slotW, 630, { fit: 'cover', position: 'attention' }).jpeg({ quality: 85 }).toBuffer();
      parts.push({ input: buf, left: x, top: 0 });
      x += slotW;
    }
    await sharp({ create: { width: 1200, height: 630, channels: 3, background: '#0A0A0A' } })
      .composite(parts).jpeg({ quality: 82, mozjpeg: true }).toFile(og);
  }
  return {
    id: 'logo', category: 'logo', type: 'photo', width: 240, height: h240,
    orientation: 'landscape', srcset: `/media/logo-240.webp 240w`, src: '/media/logo-240.webp', poster: null, order: 0,
  };
}

// ---------- go ----------
console.log(`Source: ${SOURCE}`);
if (!fs.existsSync(SOURCE)) { console.error(`Cannot find the source folder. Check "source" in scripts/media.config.json.`); process.exit(1); }
fs.mkdirSync(OUT_PHOTO, { recursive: true });
fs.mkdirSync(OUT_VIDEO, { recursive: true });
fs.mkdirSync(OUT_TIKTOK, { recursive: true });
fs.mkdirSync(path.join(ROOT, 'src', 'data'), { recursive: true });

const list = readList();
const tools = findTools();
if (!tools && (list.some((i) => i.type === 'video') || cfg.showreel)) {
  console.log('\n! ffmpeg was not found. Photos will be done. Videos are skipped.');
  console.log('  Install it with:  winget install Gyan.FFmpeg   (then close and reopen the terminal)\n');
}

const result = [];
const keep = new Set();
const videoBytes = [];
let done = 0, skipped = 0, missingVideos = 0;

for (const it of list) {
  try {
    const r = it.type === 'photo' ? await doPhoto(it) : it.type === 'tiktok' ? await doTiktok(it) : await doVideo(it, tools);
    if (!r) { if (it.type !== 'tiktok') missingVideos++; continue; }
    r.changed ? done++ : skipped++;
    result.push(r.entry);
    if (r.bytes) videoBytes.push([r.entry.id, r.bytes]);
    if (it.type !== 'video') console.log(`${r.changed ? 'made   ' : 'ok     '} ${r.entry.id}${it.type === 'tiktok' && ttCache[`${it.url}|${it.cover ?? ''}`]?.title ? '  - ' + ttCache[`${it.url}|${it.cover ?? ''}`].title.replace(/\s+/g, ' ').slice(0, 70) : ''}`);
  } catch (err) {
    problems.push(`${it.src}: ${err.message ?? err}`);
  }
}
fs.writeFileSync(TT_CACHE, JSON.stringify(ttCache, null, 2) + '\n');

if (cfg.showreel) {
  const abs = path.join(SOURCE, cfg.showreel);
  if (!fs.existsSync(abs)) problems.push(`Showreel not found: ${cfg.showreel}`);
  else {
    const r = await doVideo({ id: 'showreel', src: cfg.showreel, abs, type: 'video', category: 'showreel', order: 0 }, tools);
    if (r) { result.unshift(r.entry); videoBytes.push(['showreel', r.bytes]); } else missingVideos++;
  }
}
const logo = await doBrand();
if (logo) result.unshift(logo);

fs.writeFileSync(path.join(ROOT, 'src', 'data', 'media.json'), JSON.stringify(result, null, 2) + '\n');

// what is in public/media that nothing uses now?
for (const e of result) {
  for (const f of [...(e.srcset.match(/\/media\/[^ ,]+/g) ?? []), e.src, e.poster].filter(Boolean)) keep.add(path.join(PUBLIC, f.replace(/^\//, '')));
}
const orphans = [];
for (const dir of [OUT_PHOTO, OUT_VIDEO, OUT_TIKTOK]) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    if (!keep.has(p)) orphans.push(p);
  }
}

// ---------- report ----------
const sizeOf = (dir, re) => fs.readdirSync(dir).filter((n) => re.test(n)).reduce((s, n) => s + fs.statSync(path.join(dir, n)).size, 0);
console.log('\n--- Done ---');
console.log(`Made or updated: ${done}, already up to date: ${skipped}`);
console.log(`Items in src/data/media.json: ${result.length} (${result.filter((e) => e.type === 'photo' && e.category !== 'logo').length} photos, ${result.filter((e) => e.type === 'video').length} videos incl. showreel, ${result.filter((e) => e.type === 'tiktok').length} TikToks)`);
console.log(`Photo files: ${kb(sizeOf(OUT_PHOTO, /\.webp$/))} in total`);
if (videoBytes.length) {
  console.log('Videos:');
  for (const [id, b] of videoBytes) console.log(`  ${id.padEnd(28)} ${mb(b)}${b > MAX_MB * 1048576 ? '   <-- bigger than ' + MAX_MB + ' MB' : ''}`);
}
if (missingVideos) console.log(`Videos skipped: ${missingVideos} (ffmpeg missing or failed)`);
if (orphans.length) {
  if (PRUNE) { for (const p of orphans) fs.rmSync(p); console.log(`Deleted ${orphans.length} unused web file(s).`); }
  else console.log(`\n${orphans.length} web file(s) in public/media are no longer used. Run with --prune to delete them:\n  ${orphans.map((p) => posix(path.relative(ROOT, p))).join('\n  ')}`);
}
for (const w of warnings) console.log(`! ${w}`);
if (problems.length) {
  console.log('\nProblems:');
  for (const p of problems) console.log(`  - ${p}`);
  process.exitCode = 1;
}
