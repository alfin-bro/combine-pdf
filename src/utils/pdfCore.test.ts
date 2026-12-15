import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import {
  moveItem,
  swapAdjacentItem,
  sortPdfItems,
  removeItemById,
  sanitizeOutputFilename,
  stripPdfExtension,
  formatFileSize,
  computeSizeDelta,
  isLikelyPdfFile,
  mergePdfBuffers,
  inspectPdfBuffer,
  createSamplePdfPair,
} from './pdfCore';

test('moveItem and swapAdjacentItem reorder cleanly without mutating input', () => {
  const original = ['A', 'B', 'C', 'D'];
  const moved = moveItem(original, 0, 2);
  assert.deepEqual(moved, ['B', 'C', 'A', 'D']);
  assert.deepEqual(original, ['A', 'B', 'C', 'D']);

  assert.deepEqual(swapAdjacentItem(original, 1, 'up'), ['B', 'A', 'C', 'D']);
  assert.deepEqual(swapAdjacentItem(original, 1, 'down'), ['A', 'C', 'B', 'D']);
  // Out-of-bounds swaps are safe no-ops
  assert.deepEqual(swapAdjacentItem(original, 0, 'up'), ['A', 'B', 'C', 'D']);
  assert.deepEqual(swapAdjacentItem(original, 3, 'down'), ['A', 'B', 'C', 'D']);
});

test('sortPdfItems handles asc, desc, and reverse with natural numeric order', () => {
  const items = [
    { displayName: 'Bab 10.pdf' },
    { displayName: 'Bab 2.pdf' },
    { displayName: 'Bab 1.pdf' },
  ];
  assert.deepEqual(
    sortPdfItems(items, 'asc').map((i) => i.displayName),
    ['Bab 1.pdf', 'Bab 2.pdf', 'Bab 10.pdf']
  );
  assert.deepEqual(
    sortPdfItems(items, 'desc').map((i) => i.displayName),
    ['Bab 10.pdf', 'Bab 2.pdf', 'Bab 1.pdf']
  );
  assert.deepEqual(
    sortPdfItems(items, 'reverse').map((i) => i.displayName),
    ['Bab 1.pdf', 'Bab 2.pdf', 'Bab 10.pdf']
  );
});

test('removeItemById removes matching item only', () => {
  const list = [{ id: '1' }, { id: '2' }, { id: '3' }];
  assert.deepEqual(removeItemById(list, '2'), [{ id: '1' }, { id: '3' }]);
});

test('sanitizeOutputFilename normalizes names, strips illegal chars, and prevents double .pdf', () => {
  assert.equal(sanitizeOutputFilename('Laporan Akhir'), 'Laporan Akhir.pdf');
  assert.equal(sanitizeOutputFilename('Laporan.pdf'), 'Laporan.pdf');
  assert.equal(sanitizeOutputFilename('Laporan.PDF.pdf'), 'Laporan.pdf');
  assert.equal(sanitizeOutputFilename('  '), 'dokumen-gabungan.pdf');
  assert.equal(sanitizeOutputFilename('Invoice: 2026/Q4*'), 'Invoice 2026Q4.pdf');
  assert.equal(stripPdfExtension('Berkas.PDF'), 'Berkas');
});

test('formatFileSize and computeSizeDelta format sizes accurately', () => {
  assert.equal(formatFileSize(0), '0 B');
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(1536), '1.5 KB');
  assert.equal(formatFileSize(128 * 1024), '128 KB');
  assert.equal(formatFileSize(2.5 * 1024 * 1024), '2.50 MB');

  const delta = computeSizeDelta(1000, 750);
  assert.equal(delta.isSmaller, true);
  assert.equal(delta.savedBytes, 250);
  assert.equal(delta.percentDiff, 25);
});

test('isLikelyPdfFile checks MIME type and extension', () => {
  assert.equal(isLikelyPdfFile({ name: 'test.pdf', type: 'application/pdf' }), true);
  assert.equal(isLikelyPdfFile({ name: 'SCAN.PDF', type: '' }), true);
  assert.equal(isLikelyPdfFile({ name: 'photo.png', type: 'image/png' }), false);
});

test('mergePdfBuffers combines PDFs in exact requested order and preserves all pages', async () => {
  // Create two distinct PDFs with unique page widths so we can assert exact merged order
  const makePdf = async (widths: number[]) => {
    const doc = await PDFDocument.create();
    for (const w of widths) {
      doc.addPage([w, 600]);
    }
    const bytes = await doc.save({ useObjectStreams: false });
    return { buffer: bytes, sizeBytes: bytes.byteLength };
  };

  const first = await makePdf([400, 410]);
  const second = await makePdf([500, 510, 520]);

  // Merge in reversed order: second then first
  const merged = await mergePdfBuffers(
    [
      { buffer: second.buffer, displayName: 'Second.pdf', sizeBytes: second.sizeBytes },
      { buffer: first.buffer, displayName: 'First.pdf', sizeBytes: first.sizeBytes },
    ],
    { mode: 'compact', stripMetadata: true, outputName: 'Gabungan Uji' }
  );

  assert.equal(merged.filename, 'Gabungan Uji.pdf');
  assert.equal(merged.pageCount, 5);
  assert.ok(merged.outputSizeBytes > 0);

  const loaded = await PDFDocument.load(merged.bytes);
  assert.equal(loaded.getPageCount(), 5);
  const widths = loaded.getPages().map((p) => Math.round(p.getWidth()));
  assert.deepEqual(widths, [500, 510, 520, 400, 410]);
  assert.equal(loaded.getTitle(), 'Gabungan Uji');
});

test('createSamplePdfPair produces valid inspectable PDFs and compact mode reduces overhead', async () => {
  const samples = await createSamplePdfPair();
  assert.equal(samples.length, 2);

  const info0 = await inspectPdfBuffer(samples[0].buffer);
  const info1 = await inspectPdfBuffer(samples[1].buffer);
  assert.equal(info0.pageCount, 2);
  assert.equal(info1.pageCount, 3);

  const compactRes = await mergePdfBuffers(
    samples.map((s) => ({ buffer: s.buffer, displayName: s.name, sizeBytes: s.sizeBytes })),
    { mode: 'compact', stripMetadata: true, outputName: 'hasil-kompak' }
  );
  const standardRes = await mergePdfBuffers(
    samples.map((s) => ({ buffer: s.buffer, displayName: s.name, sizeBytes: s.sizeBytes })),
    { mode: 'standard', stripMetadata: false, outputName: 'hasil-standar' }
  );

  assert.equal(compactRes.pageCount, 5);
  assert.equal(standardRes.pageCount, 5);
  assert.ok(
    compactRes.outputSizeBytes <= standardRes.outputSizeBytes,
    `Expected compact (${compactRes.outputSizeBytes}) <= standard (${standardRes.outputSizeBytes})`
  );
});
