import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, X, Plus, Upload } from 'lucide-react';
import { DropZone } from './components/DropZone';
import { FileQueue } from './components/FileQueue';
import { ExportPanel } from './components/ExportPanel';
import {
  MergeResult,
  OptimizationMode,
  PdfQueueItem,
  createSamplePdfPair,
  inspectPdfBuffer,
  isLikelyPdfFile,
  mergePdfBuffers,
  moveItem,
  removeItemById,
  sortPdfItems,
  stripPdfExtension,
  swapAdjacentItem,
} from './utils/pdfCore';

function triggerBlobDownload(url: string, filename: string) {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export default function App() {
  const [items, setItems] = useState<PdfQueueItem[]>([]);
  const [outputName, setOutputName] = useState('dokumen-gabungan');
  const [hasCustomOutputName, setHasCustomOutputName] = useState(false);
  const [mode, setMode] = useState<OptimizationMode>('compact');
  const [stripMetadata, setStripMetadata] = useState(true);
  const [isReading, setIsReading] = useState(false);
  const [isMerging, setIsMerging] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [mergeResult, setMergeResult] = useState<MergeResult | null>(null);
  const [isWindowDragging, setIsWindowDragging] = useState(false);

  const downloadUrlRef = useRef<string | null>(null);
  const headerFileInputRef = useRef<HTMLInputElement | null>(null);
  const dragDepthRef = useRef(0);

  const clearCachedMerge = useCallback(() => {
    setMergeResult(null);
    if (downloadUrlRef.current) {
      URL.revokeObjectURL(downloadUrlRef.current);
      downloadUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      if (downloadUrlRef.current) {
        URL.revokeObjectURL(downloadUrlRef.current);
      }
    };
  }, []);

  const ingestFiles = useCallback(
    async (fileList: FileList | File[]) => {
      dragDepthRef.current = 0;
      setIsWindowDragging(false);
      const files = Array.from(fileList);
      if (files.length === 0) return;

      setIsReading(true);
      setErrorMessage(null);

      const added: PdfQueueItem[] = [];
      const rejected: string[] = [];

      for (const file of files) {
        if (!isLikelyPdfFile(file)) {
          rejected.push(`${file.name} (bukan file PDF)`);
          continue;
        }
        try {
          const arrayBuffer = await file.arrayBuffer();
          const buffer = new Uint8Array(arrayBuffer);
          const { pageCount } = await inspectPdfBuffer(buffer);
          added.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
            originalName: file.name,
            displayName: file.name,
            sizeBytes: buffer.byteLength,
            pageCount,
            buffer,
            addedAt: Date.now(),
          });
        } catch (err) {
          const reason = err instanceof Error ? err.message : 'gagal dibaca';
          rejected.push(`${file.name} (${reason})`);
        }
      }

      if (added.length > 0) {
        clearCachedMerge();
        setItems((prev) => {
          const next = [...prev, ...added];
          if (prev.length === 0 && !hasCustomOutputName) {
            setOutputName(`${stripPdfExtension(added[0].displayName)}-gabungan`);
          }
          return next;
        });
      }

      if (rejected.length > 0) {
        setErrorMessage(
          rejected.length === 1
            ? `File dilewati: ${rejected[0]}`
            : `${rejected.length} file dilewati: ${rejected.slice(0, 2).join(', ')}${
                rejected.length > 2 ? ', dan lainnya.' : '.'
              }`
        );
      }

      setIsReading(false);
    },
    [clearCachedMerge, hasCustomOutputName]
  );

  // Allow dropping PDFs anywhere on the browser window without interfering with internal row reorder
  useEffect(() => {
    const isFileDrag = (e: DragEvent) =>
      Boolean(e.dataTransfer && e.dataTransfer.types.includes('Files'));

    const onDragEnter = (e: DragEvent) => {
      if (!isFileDrag(e)) return;
      e.preventDefault();
      dragDepthRef.current += 1;
      setIsWindowDragging(true);
    };

    const onDragOver = (e: DragEvent) => {
      if (!isFileDrag(e)) return;
      e.preventDefault();
    };

    const onDragLeave = (e: DragEvent) => {
      if (!isFileDrag(e)) return;
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) {
        setIsWindowDragging(false);
      }
    };

    const onDrop = (e: DragEvent) => {
      if (!isFileDrag(e)) return;
      e.preventDefault();
      dragDepthRef.current = 0;
      setIsWindowDragging(false);
      if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
        ingestFiles(e.dataTransfer.files);
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [ingestFiles]);

  const handleLoadSamples = useCallback(async () => {
    setIsReading(true);
    setErrorMessage(null);
    try {
      const samples = await createSamplePdfPair();
      const sampleItems: PdfQueueItem[] = samples.map((sample, idx) => ({
        id: `sample-${Date.now()}-${idx}`,
        originalName: sample.name,
        displayName: sample.name,
        sizeBytes: sample.sizeBytes,
        pageCount: sample.pageCount,
        buffer: sample.buffer,
        addedAt: Date.now() + idx,
      }));
      clearCachedMerge();
      setItems((prev) => {
        const next = [...prev, ...sampleItems];
        if (prev.length === 0 && !hasCustomOutputName) {
          setOutputName('Laporan-Proyek-Gabungan');
        }
        return next;
      });
    } catch {
      setErrorMessage('Gagal membuat contoh PDF.');
    } finally {
      setIsReading(false);
    }
  }, [clearCachedMerge, hasCustomOutputName]);

  const handleReorder = (fromIndex: number, toIndex: number) => {
    clearCachedMerge();
    setItems((prev) => moveItem(prev, fromIndex, toIndex));
  };

  const handleMoveStep = (index: number, direction: 'up' | 'down') => {
    clearCachedMerge();
    setItems((prev) => swapAdjacentItem(prev, index, direction));
  };

  const handleSort = (sortMode: 'asc' | 'desc' | 'reverse') => {
    clearCachedMerge();
    setItems((prev) => sortPdfItems(prev, sortMode));
  };

  const handleRenameItem = (id: string, nextName: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, displayName: nextName } : item))
    );
  };

  const handleRemoveItem = (id: string) => {
    clearCachedMerge();
    setItems((prev) => {
      const next = removeItemById(prev, id);
      if (next.length === 0 && !hasCustomOutputName) {
        setOutputName('dokumen-gabungan');
      }
      return next;
    });
  };

  const handleClearAll = () => {
    clearCachedMerge();
    setItems([]);
    setErrorMessage(null);
    if (!hasCustomOutputName) {
      setOutputName('dokumen-gabungan');
    }
  };

  const handleOutputNameChange = (value: string) => {
    setHasCustomOutputName(true);
    setOutputName(value);
    if (mergeResult) {
      clearCachedMerge();
    }
  };

  const handleModeChange = (nextMode: OptimizationMode) => {
    setMode(nextMode);
    if (mergeResult) {
      clearCachedMerge();
    }
  };

  const handleStripMetadataChange = (checked: boolean) => {
    setStripMetadata(checked);
    if (mergeResult) {
      clearCachedMerge();
    }
  };

  const handleCombineAndDownload = async () => {
    if (items.length === 0 || isMerging) return;
    setIsMerging(true);
    setErrorMessage(null);
    try {
      const result = await mergePdfBuffers(items, {
        mode,
        stripMetadata,
        outputName,
      });

      if (downloadUrlRef.current) {
        URL.revokeObjectURL(downloadUrlRef.current);
      }
      const blob = new Blob([new Uint8Array(result.bytes)], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      downloadUrlRef.current = url;

      setMergeResult(result);
      triggerBlobDownload(url, result.filename);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Terjadi kendala saat menggabungkan file PDF.'
      );
    } finally {
      setIsMerging(false);
    }
  };

  const handleDownloadAgain = () => {
    if (!mergeResult || !downloadUrlRef.current) return;
    triggerBlobDownload(downloadUrlRef.current, mergeResult.filename);
  };

  const totalPages = items.reduce((sum, item) => sum + item.pageCount, 0);
  const totalInputBytes = items.reduce((sum, item) => sum + item.sizeBytes, 0);

  return (
    <div className="relative min-h-screen bg-[#F5F4F0] text-[#1F1F1D] selection:bg-[#0B6CFE]/15 selection:text-[#0B6CFE]">
      {/* Fixed 5% opacity architectural masked-gradient grid ornament */}
      <div
        aria-hidden="true"
        className="grid-ornament pointer-events-none fixed inset-0 z-0"
      />

      {/* Full-window drag overlay for effortless file drop anywhere */}
      {isWindowDragging && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-[#F5F4F0]/90 p-6 backdrop-blur-xs"
        >
          <div className="flex flex-col items-center rounded-2xl border-2 border-dashed border-[#0B6CFE] bg-[#FAF9F6] px-10 py-10 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#0B6CFE]/10 text-[#0B6CFE]">
              <Upload className="h-5 w-5" strokeWidth={1.8} />
            </div>
            <p className="text-lg font-semibold text-[#1F1F1D]">
              Lepaskan file PDF di mana saja
            </p>
            <p className="mt-1 text-sm text-[#54534E]">
              File akan langsung ditambahkan ke daftar urutan
            </p>
          </div>
        </div>
      )}

      <div className="relative z-10 flex min-h-screen flex-col">
        {/* Subtle architectural hairline accent */}
        <div
          aria-hidden="true"
          className="h-[2px] w-full bg-gradient-to-r from-transparent via-[#0B6CFE]/70 to-transparent"
        />

        {/* Clean Top Bar */}
        <header className="border-b border-[#1F1F1D]/10 bg-[#F5F4F0]/85 backdrop-blur-xs">
          <div className="mx-auto flex h-15 max-w-6xl items-center justify-between gap-8 px-5 sm:px-8">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="text-xl font-semibold tracking-[-0.02em] text-[#1F1F1D] whitespace-nowrap shrink-0"
            >
              Jilid<span className="text-[#0B6CFE]">.</span>
            </a>

            <div className="hidden md:flex items-center gap-2.5 text-sm text-[#54534E]">
              <span>Gabung PDF Lokal</span>
              <span aria-hidden="true">·</span>
              <span>Tajam &amp; Ringkas</span>
              <span aria-hidden="true">·</span>
              <span>Privasi Terjaga</span>
            </div>

            <div className="flex items-center shrink-0">
              <input
                ref={headerFileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                multiple
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    ingestFiles(e.target.files);
                    e.target.value = '';
                  }
                }}
                aria-label="Unggah file PDF dari bilah atas"
                className="sr-only"
              />
              <button
                type="button"
                onClick={() => headerFileInputRef.current?.click()}
                disabled={isReading}
                className="inline-flex h-9.5 items-center justify-center gap-1.5 rounded-lg border border-[#1F1F1D]/20 bg-[#FAF9F6] px-4 text-sm font-medium text-[#1F1F1D] transition-colors duration-150 hover:bg-[#EEEDE7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B6CFE] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="h-4 w-4 text-[#0B6CFE]" strokeWidth={2.2} />
                <span>Tambah PDF</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-5 pt-6 pb-12 sm:px-8 sm:pt-8">
          <div className="max-w-2xl">
            <h1 className="text-[clamp(1.75rem,2.8vw,2.35rem)] font-semibold leading-[1.14] tracking-[-0.025em] text-[#1F1F1D] text-balance">
              Gabung file PDF tetap <span className="text-[#0B6CFE]">tajam</span>, ringkas, dan cepat.
            </h1>
            <p className="mt-2 text-[15px] leading-relaxed text-[#54534E]">
              Tarik dokumen PDF ke area kerja, atur urutan sesuai kebutuhan, ubah nama berkas, lalu unduh langsung dari browser tanpa unggah ke server.
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="mt-5 flex items-start justify-between gap-3 rounded-xl border border-[#F5C2C0] bg-[#FDF2F2] px-4 py-3 text-sm text-[#B42318]"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0" strokeWidth={2} />
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                aria-label="Tutup pesan kesalahan"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#B42318] hover:bg-[#B42318]/10 cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>
          )}

          <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
            {/* Primary Column: Dropzone + Ordered Queue */}
            <div className="lg:col-span-8">
              <DropZone
                compact={items.length > 0}
                isBusy={isReading}
                onFilesSelected={ingestFiles}
                onLoadSamples={handleLoadSamples}
              />

              {items.length > 0 && (
                <FileQueue
                  items={items}
                  onReorder={handleReorder}
                  onMoveStep={handleMoveStep}
                  onSort={handleSort}
                  onRenameItem={handleRenameItem}
                  onRemoveItem={handleRemoveItem}
                  onClearAll={handleClearAll}
                />
              )}
            </div>

            {/* Secondary Column: Rename, Optimization, Summary & Combine CTA */}
            <div className="lg:col-span-4">
              <ExportPanel
                fileCount={items.length}
                totalPages={totalPages}
                totalInputBytes={totalInputBytes}
                outputName={outputName}
                onOutputNameChange={handleOutputNameChange}
                mode={mode}
                onModeChange={handleModeChange}
                stripMetadata={stripMetadata}
                onStripMetadataChange={handleStripMetadataChange}
                isMerging={isMerging}
                mergeResult={mergeResult}
                onCombineAndDownload={handleCombineAndDownload}
                onDownloadAgain={handleDownloadAgain}
              />
            </div>
          </div>
        </main>

        {/* Quiet Minimal Footer */}
        <footer className="border-t border-[#1F1F1D]/8 bg-[#F5F4F0]/80">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-5 text-xs text-[#76746D] sm:px-8">
            <span>Jilid — Alat gabung PDF ringan di browser</span>
            <span>Pemrosesan 100% lokal · File tidak pernah meninggalkan perangkat Anda</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
