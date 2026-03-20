// Generate TheElect Connect PWA icons from the generated logo
// Uses only Node.js built-ins (zlib) — no external deps needed

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const sizes = [72, 96, 128, 144, 152, 192, 384, 512];
const outDir = path.join(__dirname, 'client', 'icons');
fs.mkdirSync(outDir, { recursive: true });

// Generate a pixel-perfect TheElect Connect branded PNG icon
// Color palette:  bg = #0d1b2a, cyan = #00b4d8, light cyan = #48cae4, white = #ffffff

function hex(h) {
  const r = parseInt(h.slice(1,3),16), g = parseInt(h.slice(3,5),16), b = parseInt(h.slice(5,7),16);
  return [r,g,b];
}
const BG    = hex('#0d1b2a');
const CYAN  = hex('#00b4d8');
const CYANL = hex('#48cae4');
const WHITE = hex('#ffffff');

function lerp(a, b, t) { return Math.round(a + (b-a)*t); }

function createIcon(size) {
  const pixels = Buffer.alloc(size * size * 4);

  // Corner radius for rounded square
  const r = size * 0.20;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;

      // Distance to nearest corner for roundedness
      const dx = Math.max(r - x, 0, x - (size - 1 - r));
      const dy = Math.max(r - y, 0, y - (size - 1 - r));
      const dist = Math.sqrt(dx*dx + dy*dy);

      let col = [...BG, 255];

      if (dist <= r) {
        // Inside rounded square — draw the T lettermark
        const nx = x / size; // normalized 0-1
        const ny = y / size;

        // Main cyan background with subtle gradient
        const gradT = lerp(0, 20, ny);
        col = [
          Math.min(255, BG[0] + gradT),
          Math.min(255, BG[1] + gradT),
          Math.min(255, BG[2] + gradT),
          255
        ];

        // === T Lettermark ===
        // Horizontal bar of T (top)
        const barX = 0.15, barXE = 0.85;
        const barY = 0.22, barYE = 0.40;
        // Vertical stem of T
        const stemX = 0.40, stemXE = 0.60;
        const stemY = 0.22, stemYE = 0.82;

        const inBar  = nx>=barX && nx<=barXE && ny>=barY && ny<=barYE;
        const inStem = nx>=stemX && nx<=stemXE && ny>=stemY && ny<=stemYE;

        if (inBar || inStem) {
          // Base cyan fill
          const blendT = (nx - barX)/(barXE - barX);
          const cr = lerp(CYAN[0], CYANL[0], blendT);
          const cg = lerp(CYAN[1], CYANL[1], blendT);
          const cb = lerp(CYAN[2], CYANL[2], blendT);
          col = [cr, cg, cb, 255];

          // Diagonal slash stripes (like the logo's lightning-cut effect)
          const diag = (nx + ny) * size;
          const slashPeriod = size * 0.28;
          const slashMod = diag % slashPeriod;
          const slashW = slashPeriod * 0.18;
          if (slashMod < slashW) {
            // White slash
            const alpha = 1 - (slashMod / slashW);
            col = [
              Math.round(col[0] * (1-alpha) + WHITE[0]*alpha),
              Math.round(col[1] * (1-alpha) + WHITE[1]*alpha),
              Math.round(col[2] * (1-alpha) + WHITE[2]*alpha),
              255
            ];
          }
        }
      } else {
        col = [...BG, 0]; // transparent outside rounded corners
      }

      pixels[idx]   = col[0];
      pixels[idx+1] = col[1];
      pixels[idx+2] = col[2];
      pixels[idx+3] = col[3];
    }
  }
  return pixels;
}

function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (const b of buf) { c = (c>>>8)^crcTable[(c^b)&0xff]; }
  return (c^0xFFFFFFFF)>>>0;
}
const crcTable = (() => { const t=[]; for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?(0xEDB88320^(c>>>1)):(c>>>1);t[n]=c;} return t; })();

function u32(n){const b=Buffer.alloc(4);b.writeUInt32BE(n);return b;}
function chunk(type,data){const t=Buffer.from(type,'ascii');const len=u32(data.length);const crc=u32(crc32(Buffer.concat([t,data])));return Buffer.concat([len,t,data,crc]);}

function buildPNG(size, pixels) {
  const sig = Buffer.from([137,80,78,71,13,10,26,10]);
  // IHDR
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size,0); ihdr.writeUInt32BE(size,4);
  ihdr[8]=8; ihdr[9]=6; // 8-bit RGBA
  const IHDR = chunk('IHDR', ihdr);
  // IDAT
  const lines = [];
  for(let y=0;y<size;y++){
    lines.push(Buffer.from([0])); // filter none
    lines.push(pixels.slice(y*size*4,(y+1)*size*4));
  }
  const raw = Buffer.concat(lines);
  const compressed = zlib.deflateSync(raw, {level:9});
  const IDAT = chunk('IDAT', compressed);
  const IEND = chunk('IEND', Buffer.alloc(0));
  return Buffer.concat([sig, IHDR, IDAT, IEND]);
}

console.log('⚡ Generating TheElect Connect icons...');
for (const size of sizes) {
  const pixels = createIcon(size);
  const png    = buildPNG(size, pixels);
  const out    = path.join(outDir, `icon-${size}x${size}.png`);
  fs.writeFileSync(out, png);
  console.log(`  ✅ icon-${size}x${size}.png (${(png.length/1024).toFixed(1)}KB)`);
}
console.log('🎉 All icons created in client/icons/');
