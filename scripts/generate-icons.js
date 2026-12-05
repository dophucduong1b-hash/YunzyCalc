const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, combined, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0))
  ]);
}

function clamp(v, min = 0, max = 1) {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function sdRoundedRect(px, py, cx, cy, hw, hh, r) {
  const dx = Math.abs(px - cx) - hw + r;
  const dy = Math.abs(py - cy) - hh + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
}

function blendOver(buf, idx, r, g, b, a) {
  const alpha = clamp(a);
  if (alpha <= 0) return;
  const inv = 1 - alpha;
  buf[idx] = Math.round(buf[idx] * inv + r * alpha);
  buf[idx + 1] = Math.round(buf[idx + 1] * inv + g * alpha);
  buf[idx + 2] = Math.round(buf[idx + 2] * inv + b * alpha);
  buf[idx + 3] = Math.round(clamp(buf[idx + 3] / 255 + alpha * (1 - buf[idx + 3] / 255)) * 255);
}

/**
 * Render an architectural Liquid Glass calculator icon (neutral silver-slate + warm amber '=').
 */
function renderIcon(size, opts = {}) {
  const { maskable = false, roundClip = false, transparentBg = false } = opts;
  const rgba = Buffer.alloc(size * size * 4);
  const aa = 1.35 / size;
  const scale = maskable || transparentBg ? 0.78 : 1.0;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      const v = (y + 0.5) / size;
      const idx = (y * size + x) * 4;

      let bgAlpha = 1;
      if (!maskable && !transparentBg) {
        if (roundClip) {
          const d = Math.hypot(u - 0.5, v - 0.5) - 0.465;
          bgAlpha = 1 - smoothstep(-aa, aa, d);
        } else {
          const d = sdRoundedRect(u, v, 0.5, 0.5, 0.465, 0.465, 0.115);
          bgAlpha = 1 - smoothstep(-aa, aa, d);
        }
      }

      if (!transparentBg) {
        if (bgAlpha <= 0) continue;
        // Neutral architectural graphite-silver studio surface (zero AI neon gradients)
        const lightFalloff = 1 - clamp(v * 0.85 + u * 0.15);
        const topGlow = Math.exp(-((u - 0.5) ** 2 * 2.2 + (v - 0.12) ** 2 * 4.5)) * 0.08;
        const baseLum = 28 + lightFalloff * 24 + topGlow * 255;
        rgba[idx] = Math.round(clamp(baseLum, 0, 255));
        rgba[idx + 1] = Math.round(clamp(baseLum + 2, 0, 255));
        rgba[idx + 2] = Math.round(clamp(baseLum + 6, 0, 255));
        rgba[idx + 3] = Math.round(bgAlpha * 255);
      }

      // Coordinates mapped inside glass calculator card
      const gu = 0.5 + (u - 0.5) / scale;
      const gv = 0.5 + (v - 0.5) / scale;

      // Outer Liquid Glass tile frame
      const cardDist = sdRoundedRect(gu, gv, 0.5, 0.5, 0.285, 0.345, 0.085);
      const cardMask = 1 - smoothstep(-aa, aa, cardDist);
      if (cardMask > 0) {
        const glassHighlight = smoothstep(0.85, 0.15, gv) * 0.12;
        blendOver(rgba, idx, 255, 255, 255, cardMask * (0.14 + glassHighlight));

        // Crisp specular rim
        const rimMask = (1 - smoothstep(0, aa * 2.1, Math.abs(cardDist))) * (1 - smoothstep(0.15, 0.9, gv) * 0.6);
        blendOver(rgba, idx, 255, 255, 255, rimMask * 0.58);
      }

      // Inner display window at top of calculator
      const dispDist = sdRoundedRect(gu, gv, 0.5, 0.315, 0.215, 0.075, 0.032);
      const dispMask = 1 - smoothstep(-aa, aa, dispDist);
      if (dispMask > 0) {
        blendOver(rgba, idx, 236, 239, 244, dispMask * 0.22);
        const dispRim = 1 - smoothstep(0, aa * 1.8, Math.abs(dispDist));
        blendOver(rgba, idx, 255, 255, 255, dispRim * 0.35);
      }

      // Minimal 3x3 key grid (2x2 neutral keys + 1 tall warm amber '=' pill on right)
      const cols = [0.355, 0.5, 0.645];
      const rows = [0.48, 0.605, 0.73];
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          // Bottom-right 2 cells merged into warm amber '=' pill
          if (c === 2 && (r === 1 || r === 2)) continue;
          const kx = cols[c];
          const ky = rows[r];
          const kd = sdRoundedRect(gu, gv, kx, ky, 0.052, 0.044, 0.022);
          const km = 1 - smoothstep(-aa, aa, kd);
          if (km > 0) {
            if (c === 2 && r === 0) {
              blendOver(rgba, idx, 245, 158, 11, km * 0.92);
            } else {
              blendOver(rgba, idx, 245, 247, 250, km * 0.76);
            }
          }
        }
      }

      // Tall warm Apple amber '=' key on bottom-right
      const eqDist = sdRoundedRect(gu, gv, cols[2], (rows[1] + rows[2]) / 2, 0.052, 0.106, 0.026);
      const eqMask = 1 - smoothstep(-aa, aa, eqDist);
      if (eqMask > 0) {
        blendOver(rgba, idx, 245, 150, 11, eqMask * 0.96);
        const eqRim = 1 - smoothstep(0, aa * 1.6, Math.abs(eqDist));
        blendOver(rgba, idx, 255, 255, 255, eqRim * 0.35 * (1 - gv));
      }

      // Subtle '=' bars inside the amber pill
      const bar1 = sdRoundedRect(gu, gv, cols[2], (rows[1] + rows[2]) / 2 - 0.017, 0.024, 0.006, 0.003);
      const bar2 = sdRoundedRect(gu, gv, cols[2], (rows[1] + rows[2]) / 2 + 0.017, 0.024, 0.006, 0.003);
      const barMask = Math.max(1 - smoothstep(-aa, aa, bar1), 1 - smoothstep(-aa, aa, bar2));
      if (barMask > 0) {
        blendOver(rgba, idx, 255, 255, 255, barMask * 0.95);
      }
    }
  }

  return encodePng(size, size, rgba);
}

function writePng(filePath, size, opts) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, renderIcon(size, opts));
}

function main() {
  const rootDir = path.resolve(__dirname, '..');
  const pwaIconsDir = path.join(rootDir, 'www', 'icons');

  writePng(path.join(pwaIconsDir, 'favicon-32.png'), 32, { maskable: false });
  writePng(path.join(pwaIconsDir, 'apple-touch-icon.png'), 180, { maskable: true });
  writePng(path.join(pwaIconsDir, 'icon-192.png'), 192, { maskable: false });
  writePng(path.join(pwaIconsDir, 'icon-512.png'), 512, { maskable: false });
  writePng(path.join(pwaIconsDir, 'icon-maskable-512.png'), 512, { maskable: true });
  console.log('Generated PWA icons in', pwaIconsDir);

  const androidResDir = path.join(rootDir, 'android', 'app', 'src', 'main', 'res');
  if (fs.existsSync(androidResDir)) {
    const densities = [
      { name: 'mdpi', size: 48, fg: 108 },
      { name: 'hdpi', size: 72, fg: 162 },
      { name: 'xhdpi', size: 96, fg: 216 },
      { name: 'xxhdpi', size: 144, fg: 324 },
      { name: 'xxxhdpi', size: 192, fg: 432 }
    ];

    densities.forEach((d) => {
      const dir = path.join(androidResDir, `mipmap-${d.name}`);
      writePng(path.join(dir, 'ic_launcher.png'), d.size, { maskable: false });
      writePng(path.join(dir, 'ic_launcher_round.png'), d.size, { roundClip: true });
      writePng(path.join(dir, 'ic_launcher_foreground.png'), d.fg, { transparentBg: true });
    });
    console.log('Generated Android mipmap icons in', androidResDir);
  }
}

main();
