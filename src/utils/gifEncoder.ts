/**
 * Pure TypeScript Animated GIF89a binary encoder.
 * Uses a 256-color RGB 6x7x6 + grayscale perceptual palette (252 + 4 entries -> 256 table)
 * and variable-width GIF LZW compression with deferred-clear-code table reset,
 * producing standards-compliant looping GIF89a binaries 100% client-side.
 */

export interface GifFrameInput {
  rgba: Uint8ClampedArray | Uint8Array;
  delayMs: number;
}

// Build a deterministic 256-color palette: 6x7x6 RGB cube (252) + 4 pure grayscale steps (256)
function build256Palette(): { paletteBytes: Uint8Array; rVals: number[]; gVals: number[]; bVals: number[] } {
  const paletteBytes = new Uint8Array(256 * 3);
  const rLevels = [0, 51, 102, 153, 204, 255]; // 6
  const gLevels = [0, 42, 85, 128, 170, 212, 255]; // 7
  const bLevels = [0, 51, 102, 153, 204, 255]; // 6

  const rVals: number[] = [];
  const gVals: number[] = [];
  const bVals: number[] = [];

  let idx = 0;
  for (let ri = 0; ri < 6; ri++) {
    for (let gi = 0; gi < 7; gi++) {
      for (let bi = 0; bi < 6; bi++) {
        const r = rLevels[ri];
        const g = gLevels[gi];
        const b = bLevels[bi];
        paletteBytes[idx * 3] = r;
        paletteBytes[idx * 3 + 1] = g;
        paletteBytes[idx * 3 + 2] = b;
        rVals.push(r);
        gVals.push(g);
        bVals.push(b);
        idx++;
      }
    }
  }

  // Remaining 4 slots: mid-tone neutral grays for smoother gradients
  const extras = [
    [32, 32, 32],
    [96, 96, 96],
    [160, 160, 160],
    [224, 224, 224],
  ];
  for (const [r, g, b] of extras) {
    paletteBytes[idx * 3] = r;
    paletteBytes[idx * 3 + 1] = g;
    paletteBytes[idx * 3 + 2] = b;
    rVals.push(r);
    gVals.push(g);
    bVals.push(b);
    idx++;
  }

  return { paletteBytes, rVals, gVals, bVals };
}

function quantizeFrameToIndices(
  rgba: Uint8ClampedArray | Uint8Array,
  pixelCount: number
): Uint8Array {
  const out = new Uint8Array(pixelCount);
  for (let i = 0; i < pixelCount; i++) {
    const p = i * 4;
    const a = rgba[p + 3];
    // Composite against dark background if semi-transparent
    const r = a === 255 ? rgba[p] : Math.round((rgba[p] * a) / 255);
    const g = a === 255 ? rgba[p + 1] : Math.round((rgba[p + 1] * a) / 255);
    const b = a === 255 ? rgba[p + 2] : Math.round((rgba[p + 2] * a) / 255);

    const ri = Math.min(5, Math.round((r * 5) / 255));
    const gi = Math.min(6, Math.round((g * 6) / 255));
    const bi = Math.min(5, Math.round((b * 5) / 255));
    out[i] = ri * 42 + gi * 6 + bi;
  }
  return out;
}

function lzwCompress(indices: Uint8Array, minCodeSize = 8): Uint8Array {
  const clearCode = 1 << minCodeSize; // 256
  const endCode = clearCode + 1; // 257

  const chunks: number[] = [];
  let bitBuffer = 0;
  let bitCount = 0;

  const emitCode = (code: number, width: number) => {
    bitBuffer |= code << bitCount;
    bitCount += width;
    while (bitCount >= 8) {
      chunks.push(bitBuffer & 0xff);
      bitBuffer >>>= 8;
      bitCount -= 8;
    }
  };

  let codeWidth = minCodeSize + 1; // 9 bits
  let nextCode = endCode + 1; // 258
  // Flat hash map using integer key: (prefix << 8) | suffix
  let dict = new Map<number, number>();

  emitCode(clearCode, codeWidth);

  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const key = (prefix << 8) | k;
    const found = dict.get(key);

    if (found !== undefined) {
      prefix = found;
    } else {
      emitCode(prefix, codeWidth);
      if (nextCode < 4096) {
        dict.set(key, nextCode);
        if (nextCode === 1 << codeWidth && codeWidth < 12) {
          codeWidth++;
        }
        nextCode++;
      } else {
        emitCode(clearCode, codeWidth);
        dict = new Map<number, number>();
        codeWidth = minCodeSize + 1;
        nextCode = endCode + 1;
      }
      prefix = k;
    }
  }

  emitCode(prefix, codeWidth);
  emitCode(endCode, codeWidth);
  if (bitCount > 0) {
    chunks.push(bitBuffer & 0xff);
  }

  // Pack into GIF sub-blocks (max 255 bytes each) + 0x00 block terminator
  const packed: number[] = [minCodeSize];
  for (let offset = 0; offset < chunks.length; offset += 255) {
    const slice = chunks.slice(offset, offset + 255);
    packed.push(slice.length);
    for (let j = 0; j < slice.length; j++) {
      packed.push(slice[j]);
    }
  }
  packed.push(0); // Block terminator

  return new Uint8Array(packed);
}

export function encodeAnimatedGif(
  width: number,
  height: number,
  frames: GifFrameInput[]
): Uint8Array {
  if (width < 1 || width > 65535 || height < 1 || height > 65535) {
    throw new Error('Invalid GIF dimensions');
  }
  if (frames.length === 0) {
    throw new Error('At least one frame is required to encode GIF');
  }

  const pixelCount = width * height;
  const { paletteBytes } = build256Palette();

  const parts: Uint8Array[] = [];

  // 1. Header "GIF89a"
  parts.push(new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]));

  // 2. Logical Screen Descriptor (7 bytes)
  const lsd = new Uint8Array(7);
  const lsdView = new DataView(lsd.buffer);
  lsdView.setUint16(0, width, true);
  lsdView.setUint16(2, height, true);
  lsd[4] = 0xf7; // Global Color Table flag=1, Color Res=7, Sort=0, Size=7 (2^(7+1)=256)
  lsd[5] = 0; // Background color index
  lsd[6] = 0; // Pixel aspect ratio
  parts.push(lsd);

  // 3. Global Color Table (256 * 3 bytes)
  parts.push(paletteBytes);

  // 4. Netscape 2.0 Application Extension for infinite looping
  parts.push(
    new Uint8Array([
      0x21, 0xff, 0x0b,
      0x4e, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45, 0x32, 0x2e, 0x30, // NETSCAPE2.0
      0x03, 0x01, 0x00, 0x00, 0x00, // Loop count 0 = infinite
    ])
  );

  // 5. Frames
  for (const frame of frames) {
    if (frame.rgba.length < pixelCount * 4) {
      throw new Error('Frame RGBA buffer smaller than width * height * 4');
    }
    const delayCentiseconds = Math.max(2, Math.round(frame.delayMs / 10));

    // Graphic Control Extension (8 bytes)
    const gce = new Uint8Array(8);
    const gceView = new DataView(gce.buffer);
    gce[0] = 0x21;
    gce[1] = 0xf9;
    gce[2] = 0x04; // Block size
    gce[3] = 0x04; // Disposal method 1 (do not dispose)
    gceView.setUint16(4, delayCentiseconds, true);
    gce[6] = 0x00; // Transparent color index
    gce[7] = 0x00; // Terminator
    parts.push(gce);

    // Image Descriptor (10 bytes)
    const imgDesc = new Uint8Array(10);
    const imgView = new DataView(imgDesc.buffer);
    imgDesc[0] = 0x2c;
    imgView.setUint16(1, 0, true); // left
    imgView.setUint16(3, 0, true); // top
    imgView.setUint16(5, width, true);
    imgView.setUint16(7, height, true);
    imgDesc[9] = 0x00; // Use Global Color Table
    parts.push(imgDesc);

    const indices = quantizeFrameToIndices(frame.rgba, pixelCount);
    const compressed = lzwCompress(indices, 8);
    parts.push(compressed);
  }

  // 6. GIF Trailer
  parts.push(new Uint8Array([0x3b]));

  const totalLength = parts.reduce((sum, p) => sum + p.byteLength, 0);
  const out = new Uint8Array(totalLength);
  let cursor = 0;
  for (const p of parts) {
    out.set(p, cursor);
    cursor += p.byteLength;
  }
  return out;
}

export function encodeAnimatedGifBlob(
  width: number,
  height: number,
  frames: GifFrameInput[]
): Blob {
  const bytes = encodeAnimatedGif(width, height, frames);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: 'image/gif' });
}
