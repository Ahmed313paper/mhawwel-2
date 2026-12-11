import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeIcoFromPngs } from './icoEncoder';

test('encodeIcoFromPngs produces valid 256x256 single-entry ICO binary', () => {
  const fakePng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
  const ico = encodeIcoFromPngs([{ width: 256, height: 256, pngBytes: fakePng }]);

  // 6 header + 16 dir entry + 12 payload = 34 bytes
  assert.equal(ico.byteLength, 34);

  const view = new DataView(ico.buffer, ico.byteOffset, ico.byteLength);
  // ICONDIR
  assert.equal(view.getUint16(0, true), 0); // reserved
  assert.equal(view.getUint16(2, true), 1); // type = icon
  assert.equal(view.getUint16(4, true), 1); // count = 1

  // ICONDIRENTRY (256 encodes as 0)
  assert.equal(view.getUint8(6), 0); // width
  assert.equal(view.getUint8(7), 0); // height
  assert.equal(view.getUint16(10, true), 1); // planes
  assert.equal(view.getUint16(12, true), 32); // bpp
  assert.equal(view.getUint32(14, true), fakePng.byteLength); // size
  assert.equal(view.getUint32(18, true), 22); // offset = 6 + 16

  // Embedded PNG magic bytes at offset 22
  assert.equal(ico[22], 0x89);
  assert.equal(ico[23], 0x50);
  assert.equal(ico[24], 0x4e);
  assert.equal(ico[25], 0x47);
});

test('encodeIcoFromPngs packs multi-size 32x32 + 48x48 favicon entries sequentially', () => {
  const png32 = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 10, 20]);
  const png48 = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 30, 40, 50, 60]);
  const ico = encodeIcoFromPngs([
    { width: 32, height: 32, pngBytes: png32 },
    { width: 48, height: 48, pngBytes: png48 },
  ]);

  const view = new DataView(ico.buffer, ico.byteOffset, ico.byteLength);
  assert.equal(view.getUint16(4, true), 2);

  // Entry 0 (32x32)
  assert.equal(view.getUint8(6), 32);
  assert.equal(view.getUint8(7), 32);
  assert.equal(view.getUint32(14, true), png32.byteLength);
  assert.equal(view.getUint32(18, true), 38); // 6 + 2*16 = 38

  // Entry 1 (48x48)
  assert.equal(view.getUint8(22), 48);
  assert.equal(view.getUint8(23), 48);
  assert.equal(view.getUint32(30, true), png48.byteLength);
  assert.equal(view.getUint32(34, true), 38 + png32.byteLength);
});

test('encodeIcoFromPngs rejects empty entries or out-of-range sizes', () => {
  assert.throws(() => encodeIcoFromPngs([]));
  assert.throws(() =>
    encodeIcoFromPngs([{ width: 512, height: 512, pngBytes: new Uint8Array([1, 2]) }])
  );
});
