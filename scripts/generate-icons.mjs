import { writeFileSync, mkdirSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { Buffer } from "node:buffer";
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const b of bytes) {
    crc ^= b;
    for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const header = Buffer.from(type);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([header, data])));
  return Buffer.concat([len, header, data, crc]);
}
mkdirSync("public/icons", { recursive: true });
for (const size of [192, 512]) {
  const row = size * 4 + 1;
  const data = Buffer.alloc(row * size);
  const bars = [
    [132, 220, 292],
    [194, 152, 360],
    [256, 106, 406],
    [318, 152, 360],
    [380, 220, 292],
  ];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = (x / size) * 512,
        py = (y / size) * 512;
      const orange = bars.some(
        ([cx, top, bottom]) =>
          (Math.abs(px - cx) <= 15 && py >= top && py <= bottom) ||
          Math.hypot(px - cx, py - top) <= 15 ||
          Math.hypot(px - cx, py - bottom) <= 15,
      );
      const offset = y * row + x * 4 + 1;
      data[offset] = orange ? 243 : 23;
      data[offset + 1] = orange ? 84 : 23;
      data[offset + 2] = orange ? 33 : 23;
      data[offset + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  writeFileSync(
    `public/icons/icon-${size}.png`,
    Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk("IHDR", ihdr),
      chunk("IDAT", deflateSync(data)),
      chunk("IEND", Buffer.alloc(0)),
    ]),
  );
}
