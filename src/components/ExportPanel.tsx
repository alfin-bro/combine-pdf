import React from 'react';
import { Download, CheckCircle2, Loader2, RotateCcw } from 'lucide-react';
import {
  MergeResult,
  OptimizationMode,
  computeSizeDelta,
  formatFileSize,
  sanitizeOutputFilename,
} from '../utils/pdfCore';

interface ExportPanelProps {
  fileCount: number;
  totalPages: number;
  totalInputBytes: number;
  outputName: string;
  onOutputNameChange: (value: string) => void;
  mode: OptimizationMode;
  onModeChange: (mode: OptimizationMode) => void;
  stripMetadata: boolean;
  onStripMetadataChange: (checked: boolean) => void;
  isMerging: boolean;
  mergeResult: MergeResult | null;
  onCombineAndDownload: () => void;
  onDownloadAgain: () => void;
}

export const ExportPanel: React.FC<ExportPanelProps> = ({
  fileCount,
  totalPages,
  totalInputBytes,
  outputName,
  onOutputNameChange,
  mode,
  onModeChange,
  stripMetadata,
  onStripMetadataChange,
  isMerging,
  mergeResult,
  onCombineAndDownload,
  onDownloadAgain,
}) => {
  const sanitizedPreview = sanitizeOutputFilename(outputName);
  const canCombine = fileCount > 0 && !isMerging;

  const delta = mergeResult
    ? computeSizeDelta(mergeResult.inputSizeBytes, mergeResult.outputSizeBytes)
    : null;

  return (
    <aside
      aria-labelledby="export-heading"
      className="rounded-xl border border-[#1F1F1D]/10 bg-[#FAF9F6] p-5 lg:sticky lg:top-6"
    >
      <h2
        id="export-heading"
        className="text-base font-semibold tracking-[-0.01em] text-[#1F1F1D]"
      >
        Pengaturan Hasil
      </h2>

      {/* Output Rename Input */}
      <div className="mt-4">
        <label
          htmlFor="output-filename"
          className="block text-sm font-medium text-[#1F1F1D]"
        >
          Nama file hasil
        </label>
        <div className="mt-1.5 flex items-center rounded-lg border border-[#1F1F1D]/16 bg-[#EEEDE7]/65 px-3.5 transition-colors focus-within:border-[#0B6CFE] focus-within:bg-[#FAF9F6]">
          <input
            id="output-filename"
            type="text"
            value={outputName}
            onChange={(e) => onOutputNameChange(e.target.value)}
            placeholder="dokumen-gabungan"
            autoComplete="off"
            spellCheck={false}
            className="h-10 w-full min-w-0 bg-transparent text-[15px] font-medium text-[#1F1F1D] placeholder:text-[#76746D]/75 focus:outline-none"
          />
          <span className="ml-2 shrink-0 text-sm font-semibold text-[#0B6CFE] select-none">
            .pdf
          </span>
        </div>
        <p className="mt-1.5 truncate text-xs text-[#76746D]">
          Disimpan sebagai <span className="font-medium text-[#54534E]">{sanitizedPreview}</span>
        </p>
      </div>

      {/* Optimization Mode */}
      <div className="mt-4 border-t border-[#1F1F1D]/8 pt-4">
        <span className="block text-sm font-medium text-[#1F1F1D]">
          Optimasi berkas
        </span>
        <div
          role="group"
          aria-label="Mode optimasi PDF"
          className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg bg-[#EEEDE7] p-1"
        >
          <button
            type="button"
            onClick={() => onModeChange('compact')}
            aria-pressed={mode === 'compact'}
            className={`h-8.5 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'compact'
                ? 'bg-[#FAF9F6] text-[#1F1F1D] shadow-xs ring-1 ring-[#0B6CFE]/30'
                : 'text-[#54534E] hover:text-[#1F1F1D]'
            }`}
          >
            Tajam &amp; Ringkas
          </button>
          <button
            type="button"
            onClick={() => onModeChange('standard')}
            aria-pressed={mode === 'standard'}
            className={`h-8.5 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'standard'
                ? 'bg-[#FAF9F6] text-[#1F1F1D] shadow-xs ring-1 ring-[#0B6CFE]/30'
                : 'text-[#54534E] hover:text-[#1F1F1D]'
            }`}
          >
            Kompatibel
          </button>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[#76746D]">
          {mode === 'compact'
            ? 'Vektor & teks tetap 100% tajam dengan kompresi object stream agar ukuran ringkas.'
            : 'Menyalin halaman tanpa kompresi stream untuk kompatibilitas pembaca PDF lama.'}
        </p>

        <label className="mt-3 flex items-center gap-2.5 text-sm text-[#54534E] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={stripMetadata}
            onChange={(e) => onStripMetadataChange(e.target.checked)}
            className="h-4 w-4 rounded border-[#1F1F1D]/30 accent-[#0B6CFE] cursor-pointer"
          />
          <span>Bersihkan metadata berlebih</span>
        </label>
      </div>

      {/* Clean Unboxed Summary */}
      <dl className="mt-4 space-y-2 border-t border-[#1F1F1D]/8 pt-4 text-sm">
        <div className="flex items-center justify-between gap-4">
          <dt className="text-[#54534E]">Total dokumen</dt>
          <dd className="font-medium text-[#1F1F1D] tabular-nums">{fileCount} file</dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="text-[#54534E]">Total halaman</dt>
          <dd className="font-medium text-[#1F1F1D] tabular-nums">{totalPages} halaman</dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="text-[#54534E]">Ukuran awal</dt>
          <dd className="font-medium text-[#1F1F1D] tabular-nums">
            {formatFileSize(totalInputBytes)}
          </dd>
        </div>
      </dl>

      {/* Primary Action */}
      <div className="mt-4">
        <button
          type="button"
          onClick={onCombineAndDownload}
          disabled={!canCombine}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#242422] px-5 text-[15px] font-medium text-[#F5F4F0] transition-colors duration-150 hover:bg-[#353531] active:bg-[#1B1B19] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F1F1D] disabled:cursor-not-allowed disabled:bg-[#242422]/35 whitespace-nowrap cursor-pointer"
        >
          {isMerging ? (
            <>
              <Loader2 className="h-4.5 w-4.5 animate-spin" strokeWidth={2} />
              <span>Menggabungkan PDF...</span>
            </>
          ) : (
            <>
              <Download className="h-4.5 w-4.5" strokeWidth={1.9} />
              <span>Gabung &amp; Unduh PDF</span>
            </>
          )}
        </button>

        {fileCount === 0 && (
          <p className="mt-2 text-center text-xs text-[#76746D]">
            Tambahkan minimal 1 file PDF untuk mulai menggabungkan.
          </p>
        )}
      </div>

      {/* Merge Result State */}
      {mergeResult && (
        <div
          data-testid="merge-result-panel"
          role="status"
          aria-live="polite"
          className="mt-4 rounded-lg border border-[#C5DFD0] bg-[#F1F7F4] p-3.5"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-[#1E6B43]"
              strokeWidth={2}
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#1E6B43]">
                PDF berhasil digabungkan
              </p>
              <p className="mt-0.5 truncate text-xs font-medium text-[#1F1F1D]">
                {mergeResult.filename}
              </p>
              <p className="mt-0.5 text-xs text-[#54534E] tabular-nums">
                <span>{formatFileSize(mergeResult.outputSizeBytes)}</span>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span>{mergeResult.pageCount} halaman</span>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span>{mergeResult.durationMs} ms</span>
              </p>
              {delta && delta.isSmaller && delta.percentDiff >= 1 && (
                <p className="mt-0.5 text-xs font-medium text-[#1E6B43] tabular-nums">
                  Lebih ringkas {delta.percentDiff}% ({formatFileSize(delta.savedBytes)} lebih kecil)
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onDownloadAgain}
            className="mt-2.5 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-[#1E6B43]/25 bg-[#FAF9F6] px-3 text-xs font-medium text-[#1E6B43] transition-colors hover:bg-[#E5F2EB] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1E6B43] whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.9} />
            <span>Unduh Ulang PDF</span>
          </button>
        </div>
      )}
    </aside>
  );
};
