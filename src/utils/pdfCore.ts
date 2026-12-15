import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export type OptimizationMode = 'compact' | 'standard';

export interface PdfQueueItem {
  id: string;
  originalName: string;
  displayName: string;
  sizeBytes: number;
  pageCount: number;
  buffer: Uint8Array;
  addedAt: number;
}

export interface MergeOptions {
  mode: OptimizationMode;
  stripMetadata: boolean;
  outputName: string;
}

export interface MergeResult {
  bytes: Uint8Array;
  pageCount: number;
  outputSizeBytes: number;
  inputSizeBytes: number;
  durationMs: number;
  filename: string;
  mode: OptimizationMode;
}

export interface SizeDelta {
  savedBytes: number;
  percentDiff: number;
  isSmaller: boolean;
}

export function moveItem<T>(items: readonly T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return [...items];
  }
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function swapAdjacentItem<T>(
  items: readonly T[],
  index: number,
  direction: 'up' | 'down'
): T[] {
  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  return moveItem(items, index, targetIndex);
}

export function sortPdfItems<T extends { displayName: string }>(
  items: readonly T[],
  mode: 'asc' | 'desc' | 'reverse'
): T[] {
  const next = [...items];
  if (mode === 'reverse') {
    return next.reverse();
  }
  return next.sort((a, b) => {
    const cmp = a.displayName.localeCompare(b.displayName, 'id', {
      numeric: true,
      sensitivity: 'base',
    });
    return mode === 'asc' ? cmp : -cmp;
  });
}

export function removeItemById<T extends { id: string }>(items: readonly T[], id: string): T[] {
  return items.filter((item) => item.id !== id);
}

export function stripPdfExtension(name: string): string {
  return name.trim().replace(/\.pdf$/i, '');
}

export function sanitizeOutputFilename(
  rawName: string,
  fallbackBase = 'dokumen-gabungan'
): string {
  const cleaned = rawName
    // Strip control chars and filesystem-unsafe symbols
    .replace(/[\u0000-\u001F\u007F<>:"/\\|?*]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\.+$/g, '')
    .replace(/(\.pdf)+$/i, '')
    .trim();

  const base = cleaned.length > 0 ? cleaned : fallbackBase;
  return `${base}.pdf`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  }
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function computeSizeDelta(inputBytes: number, outputBytes: number): SizeDelta {
  if (inputBytes <= 0) {
    return { savedBytes: 0, percentDiff: 0, isSmaller: false };
  }
  const diff = inputBytes - outputBytes;
  const percentDiff = Math.round((Math.abs(diff) / inputBytes) * 100);
  return {
    savedBytes: diff,
    percentDiff,
    isSmaller: diff > 0,
  };
}

export function isLikelyPdfFile(file: { name: string; type?: string }): boolean {
  const lowerName = file.name.toLowerCase();
  return file.type === 'application/pdf' || lowerName.endsWith('.pdf');
}

export async function inspectPdfBuffer(
  buffer: Uint8Array
): Promise<{ pageCount: number; title?: string }> {
  try {
    const doc = await PDFDocument.load(buffer, {
      ignoreEncryption: false,
      updateMetadata: false,
    });
    const pageCount = doc.getPageCount();
    if (pageCount <= 0) {
      throw new Error('File PDF tidak memiliki halaman yang valid.');
    }
    return {
      pageCount,
      title: doc.getTitle() || undefined,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/encrypted|password/i.test(msg)) {
      throw new Error('File dilindungi kata sandi dan tidak dapat digabungkan.');
    }
    throw new Error('File tidak dapat dibaca sebagai PDF yang valid.');
  }
}

export async function mergePdfBuffers(
  items: ReadonlyArray<Pick<PdfQueueItem, 'buffer' | 'displayName' | 'sizeBytes'>>,
  options: MergeOptions
): Promise<MergeResult> {
  if (items.length === 0) {
    throw new Error('Tambahkan minimal 1 file PDF untuk digabungkan.');
  }

  const start = performance.now();
  const mergedDoc = await PDFDocument.create();
  let totalInputBytes = 0;

  for (const item of items) {
    totalInputBytes += item.sizeBytes;
    const srcDoc = await PDFDocument.load(item.buffer, {
      ignoreEncryption: false,
      updateMetadata: false,
    });
    const indices = srcDoc.getPageIndices();
    const copiedPages = await mergedDoc.copyPages(srcDoc, indices);
    for (const page of copiedPages) {
      mergedDoc.addPage(page);
    }
  }

  const filename = sanitizeOutputFilename(options.outputName);
  const titleBase = stripPdfExtension(filename);

  if (options.stripMetadata) {
    mergedDoc.setTitle(titleBase);
    mergedDoc.setAuthor('');
    mergedDoc.setSubject('');
    mergedDoc.setKeywords([]);
    mergedDoc.setProducer('');
    mergedDoc.setCreator('');
  } else {
    mergedDoc.setTitle(titleBase);
    mergedDoc.setCreator('Jilid PDF');
  }

  const bytes = await mergedDoc.save({
    useObjectStreams: options.mode === 'compact',
    addDefaultPage: false,
    objectsPerTick: 100,
    updateFieldAppearances: false,
  });

  const durationMs = Math.max(1, Math.round(performance.now() - start));

  return {
    bytes,
    pageCount: mergedDoc.getPageCount(),
    outputSizeBytes: bytes.byteLength,
    inputSizeBytes: totalInputBytes,
    durationMs,
    filename,
    mode: options.mode,
  };
}

export async function createSamplePdfPair(): Promise<
  Array<{ name: string; buffer: Uint8Array; pageCount: number; sizeBytes: number }>
> {
  const buildSample = async (
    name: string,
    heading: string,
    pages: Array<{ label: string; lines: string[] }>
  ) => {
    const doc = await PDFDocument.create();
    const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
    const fontRegular = await doc.embedFont(StandardFonts.Helvetica);

    pages.forEach((p, idx) => {
      const page = doc.addPage([595.28, 841.89]); // A4
      const { height } = page.getSize();

      page.drawText(heading, {
        x: 56,
        y: height - 72,
        size: 20,
        font: fontBold,
        color: rgb(0.12, 0.12, 0.11),
      });

      page.drawText(`${p.label}  —  Halaman ${idx + 1} dari ${pages.length}`, {
        x: 56,
        y: height - 98,
        size: 11,
        font: fontRegular,
        color: rgb(0.42, 0.41, 0.39),
      });

      page.drawLine({
        start: { x: 56, y: height - 114 },
        end: { x: 539, y: height - 114 },
        thickness: 0.75,
        color: rgb(0.75, 0.74, 0.71),
      });

      p.lines.forEach((line, lineIdx) => {
        page.drawText(line, {
          x: 56,
          y: height - 148 - lineIdx * 22,
          size: 11.5,
          font: fontRegular,
          color: rgb(0.18, 0.18, 0.17),
        });
      });
    });

    const bytes = await doc.save({ useObjectStreams: false });
    return {
      name,
      buffer: bytes,
      pageCount: pages.length,
      sizeBytes: bytes.byteLength,
    };
  };

  const docA = await buildSample('01-Ringkasan-Proyek.pdf', 'Ringkasan Proyek Q4', [
    {
      label: 'Ikhtisar Eksekutif',
      lines: [
        'Dokumen contoh ini dibuat langsung di browser dengan teks vektor tajam.',
        'Saat digabungkan, setiap garis dan huruf dipertahankan tanpa penurunan kualitas.',
        'Anda dapat mengubah urutan dokumen, mengganti nama file, lalu mengunduh hasilnya.',
      ],
    },
    {
      label: 'Jadwal Implementasi',
      lines: [
        'Minggu 1: Pengumpulan dokumen dan verifikasi struktur halaman.',
        'Minggu 2: Penggabungan arsip dengan kompresi object stream PDF.',
        'Minggu 3: Distribusi dokumen akhir dengan ukuran file yang ringkas.',
      ],
    },
  ]);

  const docB = await buildSample('02-Lampiran-Anggaran.pdf', 'Lampiran Anggaran Operasional', [
    {
      label: 'Rincian Biaya',
      lines: [
        'Pos A — Infrastruktur dan Operasional : Rp 18.500.000',
        'Pos B — Dokumentasi dan Audit Mutu    : Rp 7.250.000',
        'Pos C — Cadangan Teknis               : Rp 4.250.000',
      ],
    },
    {
      label: 'Catatan Persetujuan',
      lines: [
        'Seluruh halaman lampiran ini akan menyatu mulus sesuai urutan di daftar.',
        'Kompresi struktur PDF membantu menjaga ukuran tetap kecil dan cepat dibuka.',
      ],
    },
    {
      label: 'Penutup',
      lines: [
        'Selesai. Silakan unduh hasil gabungan dan periksa ketajaman teks pada zoom 400%.',
      ],
    },
  ]);

  return [docA, docB];
}
