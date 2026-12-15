import React, { useRef, useState } from 'react';
import { Upload, Plus, FileText } from 'lucide-react';

interface DropZoneProps {
  compact: boolean;
  isBusy: boolean;
  onFilesSelected: (files: FileList | File[]) => void;
  onLoadSamples: () => void;
}

export const DropZone: React.FC<DropZoneProps> = ({
  compact,
  isBusy,
  onFilesSelected,
  onLoadSamples,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragActive, setIsDragActive] = useState(false);

  const openFilePicker = () => {
    inputRef.current?.click();
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFilesSelected(e.target.files);
      e.target.value = '';
    }
  };

  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(true);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
    if (!isDragActive) setIsDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    const related = e.relatedTarget as Node | null;
    if (!e.currentTarget.contains(related)) {
      setIsDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesSelected(e.dataTransfer.files);
    }
  };

  if (compact) {
    return (
      <div
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        data-testid="dropzone-compact"
        className={`rounded-xl border-[1.5px] border-dashed px-5 py-4 transition-colors duration-150 ${
          isDragActive
            ? 'border-[#0B6CFE] bg-[#0B6CFE]/[0.04]'
            : 'border-[#1F1F1D]/20 bg-[#FAF9F6] hover:border-[#0B6CFE]/50'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,application/pdf"
          multiple
          onChange={handleInputChange}
          aria-label="Pilih file PDF tambahan"
          className="sr-only"
          data-testid="pdf-file-input"
        />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0B6CFE]/[0.08] text-[#0B6CFE]">
              <Upload className="h-4.5 w-4.5" strokeWidth={1.8} />
            </div>
            <div className="min-w-0">
              <p className="text-[15px] font-medium text-[#1F1F1D] leading-snug">
                {isDragActive ? 'Lepaskan file PDF untuk menambahkan' : 'Tarik file PDF tambahan ke sini'}
              </p>
              <p className="text-xs text-[#76746D] leading-normal">
                Mendukung banyak file sekaligus, diproses langsung di perangkat Anda
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={openFilePicker}
            disabled={isBusy}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#1F1F1D]/18 bg-[#FAF9F6] px-4 text-sm font-medium text-[#1F1F1D] transition-colors duration-150 hover:bg-[#EEEDE7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B6CFE] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4 text-[#0B6CFE]" strokeWidth={2.2} />
            <span>Tambah File</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      data-testid="dropzone-empty"
      className={`flex min-h-[360px] flex-col items-center justify-center rounded-xl border-[1.5px] border-dashed px-6 py-12 text-center transition-colors duration-150 ${
        isDragActive
          ? 'border-[#0B6CFE] bg-[#0B6CFE]/[0.04]'
          : 'border-[#1F1F1D]/22 bg-[#FAF9F6] hover:border-[#0B6CFE]/50'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,application/pdf"
        multiple
        onChange={handleInputChange}
        aria-label="Pilih file PDF"
        className="sr-only"
        data-testid="pdf-file-input"
      />

      <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-xl border border-[#0B6CFE]/20 bg-[#0B6CFE]/[0.07] text-[#0B6CFE]">
        <FileText className="h-6 w-6" strokeWidth={1.7} />
      </div>

      <h2 className="text-xl font-semibold tracking-[-0.01em] text-[#1F1F1D] text-balance">
        {isDragActive ? 'Lepaskan file PDF di sini' : 'Tarik & lepas file PDF di sini'}
      </h2>

      <p className="mt-2 max-w-md text-[15px] leading-relaxed text-[#54534E]">
        Pilih beberapa dokumen PDF sekaligus untuk digabungkan dalam satu berkas yang rapi, tajam, dan ringan.
      </p>

      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={openFilePicker}
          disabled={isBusy}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#242422] px-6 text-sm font-medium text-[#F5F4F0] transition-colors duration-150 hover:bg-[#353531] active:bg-[#1B1B19] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F1F1D] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Upload className="h-4 w-4" strokeWidth={1.9} />
          <span>{isBusy ? 'Membaca file...' : 'Pilih File PDF'}</span>
        </button>

        <button
          type="button"
          onClick={onLoadSamples}
          disabled={isBusy}
          className="inline-flex h-11 items-center justify-center rounded-lg border border-[#1F1F1D]/18 bg-transparent px-5 text-sm font-medium text-[#1F1F1D] transition-colors duration-150 hover:bg-[#EEEDE7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F1F1D] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Muat 2 contoh PDF
        </button>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs text-[#76746D]">
        <span>Teks &amp; vektor tetap tajam</span>
        <span aria-hidden="true">·</span>
        <span>Ukuran hasil lebih ringkas</span>
        <span aria-hidden="true">·</span>
        <span>100% proses lokal</span>
      </div>
    </div>
  );
};
