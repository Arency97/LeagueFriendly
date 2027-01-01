const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const SIZE = 256;

// CRC32 table for valid PNG chunks
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  // Add filter byte 0 before each scanline
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function encodeIcoFromPng(pngBuf) {
  // Standard ICO header (6 bytes) + 1 directory entry (16 bytes) + PNG payload
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type = icon
  header.writeUInt16LE(1, 4); // count = 1 image

  const entry = Buffer.alloc(16);
  entry[0] = 0; // width 0 => 256px
  entry[1] = 0; // height 0 => 256px
  entry[2] = 0; // color palette count
  entry[3] = 0; // reserved
  entry.writeUInt16LE(1, 4); // planes
  entry.writeUInt16LE(32, 6); // bit count
  entry.writeUInt32LE(pngBuf.length, 8); // bytes in resource
  entry.writeUInt32LE(22, 12); // image offset (6 + 16)

  return Buffer.concat([header, entry, pngBuf]);
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Signed distance to a rounded box centered at (cx, cy) with half-sizes (hx, hy) and radius r
function sdRoundRect(x, y, cx, cy, hx, hy, r) {
  const qx = Math.abs(x - cx) - (hx - r);
  const qy = Math.abs(y - cy) - (hy - r);
  const outX = Math.max(qx, 0);
  const outY = Math.max(qy, 0);
  return Math.hypot(outX, outY) + Math.min(Math.max(qx, qy), 0) - r;
}

function sdRect(x, y, x0, y0, x1, y1) {
  const cx = (x0 + x1) * 0.5;
  const cy = (y0 + y1) * 0.5;
  return sdRoundRect(x, y, cx, cy, (x1 - x0) * 0.5, (y1 - y0) * 0.5, 0);
}

// Blend src RGBA (0..255, alpha 0..1) over dst RGBA buffer
function blendPixel(buf, idx, r, g, b, a) {
  const da = buf[idx + 3] / 255;
  const outA = a + da * (1 - a);
  if (outA <= 0) return;
  buf[idx] = Math.round((r * a + buf[idx] * da * (1 - a)) / outA);
  buf[idx + 1] = Math.round((g * a + buf[idx + 1] * da * (1 - a)) / outA);
  buf[idx + 2] = Math.round((b * a + buf[idx + 2] * da * (1 - a)) / outA);
  buf[idx + 3] = Math.round(outA * 255);
}

function renderIcon() {
  const rgba = Buffer.alloc(SIZE * SIZE * 4);
  const cx = SIZE / 2;
  const cy = SIZE / 2;

  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const px = x + 0.5;
      const py = y + 0.5;
      const idx = (y * SIZE + x) * 4;

      // Outer rounded square mask
      const dOuter = sdRoundRect(px, py, cx, cy, 120, 120, 46);
      const maskA = clamp01(0.5 - dOuter);
      if (maskA <= 0) continue;

      // Subtle vertical + radial obsidian gradient (#0B0E14 -> #111827 with faint teal glow at top-right)
      const gradT = clamp01(py / SIZE);
      let bgR = lerp(17, 11, gradT);
      let bgG = lerp(24, 14, gradT);
      let bgB = lerp(39, 20, gradT);

      const glowDist = Math.hypot(px - 190, py - 58) / 170;
      const glow = Math.pow(clamp01(1 - glowDist), 2.2) * 0.24;
      bgR = lerp(bgR, 10, glow);
      bgG = lerp(bgG, 200, glow);
      bgB = lerp(bgB, 185, glow);

      const goldGlowDist = Math.hypot(px - 70, py - 210) / 150;
      const goldGlow = Math.pow(clamp01(1 - goldGlowDist), 2.5) * 0.14;
      bgR = lerp(bgR, 200, goldGlow);
      bgG = lerp(bgG, 170, goldGlow);
      bgB = lerp(bgB, 110, goldGlow);

      blendPixel(rgba, idx, bgR, bgG, bgB, maskA);

      // Outer Hextech Gold border (#C8AA6E) — thickness ~10px
      const dBorderOuter = Math.abs(sdRoundRect(px, py, cx, cy, 114, 114, 42)) - 5.2;
      const borderOuterA = clamp01(0.5 - dBorderOuter) * maskA;
      if (borderOuterA > 0) {
        const gGrad = clamp01((px + py) / (SIZE * 2));
        const br = lerp(240, 165, gGrad);
        const bg = lerp(218, 128, gGrad);
        const bb = lerp(164, 72, gGrad);
        blendPixel(rgba, idx, br, bg, bb, borderOuterA);
      }

      // Inner subtle gold hairline border
      const dBorderInner = Math.abs(sdRoundRect(px, py, cx, cy, 98, 98, 30)) - 1.4;
      const borderInnerA = clamp01(0.5 - dBorderInner) * maskA * 0.45;
      if (borderInnerA > 0) {
        blendPixel(rgba, idx, 200, 170, 110, borderInnerA);
      }

      // Geometric bold "L" monogram in Electric Cyan (#0AC8B9)
      const dL = Math.min(
        sdRoundRect(px, py, 69, 118, 12, 54, 4), // vertical stem
        sdRoundRect(px, py, 91, 160, 34, 12, 4)  // bottom bar
      );
      // Geometric bold "F" monogram in Electric Cyan (#0AC8B9)
      const dF = Math.min(
        sdRoundRect(px, py, 149, 118, 12, 54, 4), // vertical stem
        sdRoundRect(px, py, 173, 76, 36, 12, 4),  // top bar
        sdRoundRect(px, py, 168, 116, 30, 10.5, 4) // middle bar
      );
      const dLF = Math.min(dL, dF);

      // Soft cyan drop glow behind LF
      const glowLfA = Math.pow(clamp01(1 - Math.max(0, dLF) / 14), 2.2) * 0.35 * maskA;
      if (glowLfA > 0) {
        blendPixel(rgba, idx, 10, 200, 185, glowLfA);
      }

      const lfA = clamp01(0.5 - dLF) * maskA;
      if (lfA > 0) {
        const lGrad = clamp01((py - 64) / 108);
        blendPixel(rgba, idx, lerp(58, 10, lGrad), lerp(236, 182, lGrad), lerp(224, 172, lGrad), lfA);
      }

      // Subtle Hextech Gold accent underline bar beneath "LF"
      const dAccent = sdRoundRect(px, py, cx, 194, 62, 4.5, 3);
      const accentA = clamp01(0.5 - dAccent) * maskA;
      if (accentA > 0) {
        blendPixel(rgba, idx, 212, 182, 118, accentA * 0.95);
      }

      // Tiny diamond ornament centered on top border
      const dDiamond = Math.abs(px - cx) + Math.abs(py - 19) - 9;
      const diamondA = clamp01(0.5 - dDiamond) * maskA;
      if (diamondA > 0) {
        blendPixel(rgba, idx, 240, 230, 210, diamondA);
      }
    }
  }

  return rgba;
}

const outDir = path.join(__dirname, '..', 'build');
fs.mkdirSync(outDir, { recursive: true });

const rgba = renderIcon();
const pngBuf = encodePng(SIZE, SIZE, rgba);
const icoBuf = encodeIcoFromPng(pngBuf);

const pngPath = path.join(outDir, 'icon.png');
const icoPath = path.join(outDir, 'icon.ico');
fs.writeFileSync(pngPath, pngBuf);
fs.writeFileSync(icoPath, icoBuf);

console.log(`Generated ${pngPath} (${pngBuf.length} bytes)`);
console.log(`Generated ${icoPath} (${icoBuf.length} bytes)`);
