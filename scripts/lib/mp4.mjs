// Tiny MP4 / MOV header reader. Gives width, height, length. No ffmpeg needed.
import fs from 'node:fs';

function readBox(fd, pos, end) {
  const h = Buffer.alloc(16);
  if (pos + 8 > end) return null;
  fs.readSync(fd, h, 0, 16, pos);
  let size = h.readUInt32BE(0);
  const type = h.toString('latin1', 4, 8);
  let head = 8;
  if (size === 1) { size = Number(h.readBigUInt64BE(8)); head = 16; }
  else if (size === 0) size = end - pos;
  if (size < head) return null;
  return { type, start: pos, head, size };
}

function* children(buf, from = 0, to = buf.length) {
  let p = from;
  while (p + 8 <= to) {
    let size = buf.readUInt32BE(p);
    const type = buf.toString('latin1', p + 4, p + 8);
    let head = 8;
    if (size === 1) { size = Number(buf.readBigUInt64BE(p + 8)); head = 16; }
    else if (size === 0) size = to - p;
    if (size < head) return;
    yield { type, body: p + head, end: Math.min(p + size, to) };
    p += size;
  }
}

/** @returns {{width:number,height:number,duration:number,rotation:number,hasAudio:boolean}|null} */
export function probeVideo(file) {
  const fd = fs.openSync(file, 'r');
  try {
    const total = fs.fstatSync(fd).size;
    let pos = 0, moov = null;
    while (pos < total) {
      const b = readBox(fd, pos, total);
      if (!b) break;
      if (b.type === 'moov') { moov = b; break; }
      pos += b.size;
    }
    if (!moov) return null;
    const buf = Buffer.alloc(moov.size - moov.head);
    fs.readSync(fd, buf, 0, buf.length, moov.start + moov.head);
    let duration = 0, width = 0, height = 0, rotation = 0, hasAudio = false;
    for (const c of children(buf)) {
      if (c.type === 'mvhd') {
        const v = buf[c.body];
        const ts = v === 1 ? buf.readUInt32BE(c.body + 20) : buf.readUInt32BE(c.body + 12);
        const du = v === 1 ? Number(buf.readBigUInt64BE(c.body + 24)) : buf.readUInt32BE(c.body + 16);
        duration = du / ts;
      }
      if (c.type !== 'trak') continue;
      let isVideo = false, tk = null;
      for (const t of children(buf, c.body, c.end)) {
        if (t.type === 'tkhd') tk = t;
        if (t.type === 'mdia') {
          for (const m of children(buf, t.body, t.end)) {
            if (m.type === 'hdlr') {
              const kind = buf.toString('latin1', m.body + 8, m.body + 12);
              if (kind === 'vide') isVideo = true;
              if (kind === 'soun') hasAudio = true;
            }
          }
        }
      }
      if (isVideo && tk && !width) {
        const v = buf[tk.body];
        const m = tk.body + (v === 1 ? 52 : 40);
        const a = buf.readInt32BE(m) / 65536, b2 = buf.readInt32BE(m + 4) / 65536;
        rotation = Math.round((Math.atan2(b2, a) * 180) / Math.PI);
        width = buf.readUInt32BE(m + 36) / 65536;
        height = buf.readUInt32BE(m + 40) / 65536;
      }
    }
    if (Math.abs(rotation) === 90) [width, height] = [height, width];
    return { width: Math.round(width), height: Math.round(height), duration, rotation, hasAudio };
  } finally {
    fs.closeSync(fd);
  }
}
