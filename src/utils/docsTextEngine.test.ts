import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import {
  csvToJson,
  decodeWindows1256Bytes,
  htmlToMarkdown,
  jsonToCsv,
  markdownToHtmlDocument,
  parsePageRanges,
  srtToVtt,
  subtitlesToPlainText,
  vttToSrt,
} from './docsTextEngine';

test('parsePageRanges parses single pages, ranges, reverse ranges, and clamps bounds', () => {
  assert.deepEqual(parsePageRanges('1-3, 5, 7', 10), [0, 1, 2, 4, 6]);
  assert.deepEqual(parsePageRanges('4-2, 2, 15', 5), [1, 2, 3]);
  assert.deepEqual(parsePageRanges('', 5), []);
});

test('jsonToCsv and csvToJson round-trip RFC-4180 with UTF-8 BOM and Arabic text', () => {
  const json = JSON.stringify([
    { name: 'أحمد، علي', role: 'مصمم "UI"' },
    { name: 'Sara', role: 'Engineer' },
  ]);
  const csv = jsonToCsv(json, true);
  assert.equal(csv.startsWith('\uFEFF'), true);

  const backToJson = JSON.parse(csvToJson(csv));
  assert.equal(backToJson.length, 2);
  assert.equal(backToJson[0].name, 'أحمد، علي');
  assert.equal(backToJson[0].role, 'مصمم "UI"');
});

test('markdownToHtmlDocument and htmlToMarkdown convert cleanly with RTL support', () => {
  const md = '# عنوان رئيسي\n\nمرحبا **بالعالم**\n\n- بند أول';
  const html = markdownToHtmlDocument(md, 'اختبار');
  assert.equal(html.includes('dir="rtl"'), true);
  assert.equal(html.includes('<h1>عنوان رئيسي</h1>'), true);
  assert.equal(html.includes('<strong>بالعالم</strong>'), true);

  const mdBack = htmlToMarkdown(html);
  assert.equal(mdBack.includes('# عنوان رئيسي'), true);
  assert.equal(mdBack.includes('**بالعالم**'), true);
});

test('SRT <-> VTT <-> TXT conversion and Windows-1256 Arabic decoding work accurately', () => {
  const srt = '1\n00:01:02,500 --> 00:01:05,000\nمرحباً بكم\n\n2\n00:01:06,100 --> 00:01:08,250\nالسطر الثاني\n';
  const vtt = srtToVtt(srt);
  assert.equal(vtt.startsWith('WEBVTT'), true);
  assert.equal(vtt.includes('00:01:02.500 --> 00:01:05.000'), true);

  const srtBack = vttToSrt(vtt);
  assert.equal(srtBack.includes('00:01:02,500 --> 00:01:05,000'), true);

  const plain = subtitlesToPlainText(srt);
  assert.equal(plain, 'مرحباً بكم\nالسطر الثاني');

  // Windows-1256 bytes for "مرحبا": م=0xE3, ر=0xD1, ح=0xCD, ب=0xC8, ا=0xC7
  const win1256 = new Uint8Array([0xe3, 0xd1, 0xcd, 0xc8, 0xc7]);
  assert.equal(decodeWindows1256Bytes(win1256), 'مرحبا');
});

test('pdf-lib creates, merges, and extracts real PDF pages deterministically', async () => {
  const pdfA = await PDFDocument.create();
  pdfA.addPage([200, 200]);
  pdfA.addPage([200, 200]);
  const bytesA = await pdfA.save();

  const pdfB = await PDFDocument.create();
  pdfB.addPage([300, 300]);
  const bytesB = await pdfB.save();

  // Merge A + B -> 3 pages
  const merged = await PDFDocument.create();
  for (const bytes of [bytesA, bytesB]) {
    const src = await PDFDocument.load(bytes);
    const copied = await merged.copyPages(src, src.getPageIndices());
    copied.forEach((p) => merged.addPage(p));
  }
  const mergedBytes = await merged.save();
  const reloadedMerged = await PDFDocument.load(mergedBytes);
  assert.equal(reloadedMerged.getPageCount(), 3);

  // Extract pages [0, 2] -> 2 pages
  const extracted = await PDFDocument.create();
  const copiedSel = await extracted.copyPages(reloadedMerged, [0, 2]);
  copiedSel.forEach((p) => extracted.addPage(p));
  assert.equal(extracted.getPageCount(), 2);
});
