// List the media in a folder: size, width x height, orientation, length.
// Read-only. It never changes or moves your files.
//
// Usage:  node scripts/inspect.mjs "My Website"
//         node scripts/inspect.mjs "My Website" --json out.json
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { probeVideo } from './lib/mp4.mjs';

const PHOTO = new Set(['.jpg', '.jpeg', '.png', '.webp', '.tif', '.tiff']);
const VIDEO = new Set(['.mp4', '.mov', '.m4v']);

const args = process.argv.slice(2);
const jsonAt = args.indexOf('--json');
const jsonOut = jsonAt >= 0 ? args[jsonAt + 1] : null;
const root = path.resolve(args.find((a, i) => !a.startsWith('--') && i !== jsonAt + 1) ?? 'My Website');

function* walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
}

const rows = [];
for (const file of walk(root)) {
  const ext = path.extname(file).toLowerCase();
  const rel = path.relative(root, file).split(path.sep).join('/');
  const row = { file: rel, bytes: fs.statSync(file).size, type: null };
  try {
    if (PHOTO.has(ext)) {
      const m = await sharp(file).metadata();
      let w = m.width, h = m.height;
      if (m.orientation && m.orientation >= 5) [w, h] = [h, w];
      Object.assign(row, { type: 'photo', width: w, height: h });
    } else if (VIDEO.has(ext)) {
      Object.assign(row, { type: 'video' }, probeVideo(file) ?? {});
    }
  } catch (err) {
    row.error = String(err.message ?? err);
  }
  if (row.width && row.height) {
    row.orientation = row.width > row.height ? 'landscape' : row.width < row.height ? 'portrait' : 'square';
  }
  rows.push(row);
}
rows.sort((a, b) => a.file.localeCompare(b.file));

const mb = (n) => (n / 1048576).toFixed(1).padStart(6) + ' MB';
for (const r of rows) {
  const dim = r.width ? `${r.width}x${r.height}`.padEnd(11) : ''.padEnd(11);
  const dur = r.duration ? ` ${r.duration.toFixed(0)}s`.padEnd(6) : '';
  console.log(`${(r.type ?? '?').padEnd(5)} ${mb(r.bytes)}  ${dim} ${(r.orientation ?? '').padEnd(9)}${dur} ${r.error ? 'ERROR ' + r.error : ''} ${r.file}`);
}
const photos = rows.filter((r) => r.type === 'photo'), videos = rows.filter((r) => r.type === 'video');
console.log(`\n${photos.length} photos (${mb(photos.reduce((s, r) => s + r.bytes, 0))}), ${videos.length} videos (${mb(videos.reduce((s, r) => s + r.bytes, 0))})`);
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(rows, null, 2));
