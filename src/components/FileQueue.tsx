import React, { useState } from 'react';
import {
  GripVertical,
  ArrowUp,
  ArrowDown,
  Pencil,
  Check,
  X,
  Trash2,
} from 'lucide-react';
import {
  PdfQueueItem,
  formatFileSize,
  stripPdfExtension,
} from '../utils/pdfCore';

interface FileQueueProps {
  items: PdfQueueItem[];
  onReorder: (fromIndex: number, toIndex: number) => void;
  onMoveStep: (index: number, direction: 'up' | 'down') => void;
  onSort: (mode: 'asc' | 'desc' | 'reverse') => void;
  onRenameItem: (id: string, nextName: string) => void;
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
}

export const FileQueue: React.FC<FileQueueProps> = ({
  items,
  onReorder,
  onMoveStep,
  onSort,
  onRenameItem,
  onRemoveItem,
  onClearAll,
}) => {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');

  const totalPages = items.reduce((acc, item) => acc + item.pageCount, 0);

  const startEdit = (item: PdfQueueItem) => {
    setEditingId(item.id);
    setDraftName(stripPdfExtension(item.displayName));
  };

  const commitEdit = (id: string, fallback: string) => {
    const trimmed = draftName.trim();
    if (trimmed.length > 0) {
      onRenameItem(id, `${stripPdfExtension(trimmed)}.pdf`);
    } else {
      onRenameItem(id, fallback);
    }
    setEditingId(null);
    setDraftName('');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setDraftName('');
  };

  const handleRowDragStart = (e: React.DragEvent<HTMLLIElement>, index: number) => {
    setDragIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(index));
  };

  const handleRowDragOver = (e: React.DragEvent<HTMLLIElement>, index: number) => {
    if (dragIndex === null) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (overIndex !== index) {
      setOverIndex(index);
    }
  };

  const handleRowDrop = (e: React.DragEvent<HTMLLIElement>, targetIndex: number) => {
    if (dragIndex === null) return;
    e.preventDefault();
    e.stopPropagation();
    if (dragIndex !== targetIndex) {
      onReorder(dragIndex, targetIndex);
    }
    setDragIndex(null);
    setOverIndex(null);
  };

  const handleRowDragEnd = () => {
    setDragIndex(null);
    setOverIndex(null);
  };

  return (
    <section aria-labelledby="queue-heading" className="mt-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <h2
            id="queue-heading"
            className="text-base font-semibold tracking-[-0.01em] text-[#1F1F1D]"
          >
            Urutan Dokumen
          </h2>
          <p className="text-xs text-[#76746D] tabular-nums">
            <span>{items.length} file</span>
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span>{totalPages} halaman</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 hidden text-xs text-[#76746D] sm:inline">Urutkan:</span>
          <button
            type="button"
            onClick={() => onSort('asc')}
            disabled={items.length < 2}
            className="h-8 rounded-md px-2.5 text-xs font-medium text-[#54534E] transition-colors hover:bg-[#EEEDE7] hover:text-[#1F1F1D] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1F1F1D] disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            A–Z
          </button>
          <button
            type="button"
            onClick={() => onSort('desc')}
            disabled={items.length < 2}
            className="h-8 rounded-md px-2.5 text-xs font-medium text-[#54534E] transition-colors hover:bg-[#EEEDE7] hover:text-[#1F1F1D] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1F1F1D] disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            Z–A
          </button>
          <button
            type="button"
            onClick={() => onSort('reverse')}
            disabled={items.length < 2}
            className="h-8 rounded-md px-2.5 text-xs font-medium text-[#54534E] transition-colors hover:bg-[#EEEDE7] hover:text-[#1F1F1D] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1F1F1D] disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            Balik
          </button>
          <span aria-hidden="true" className="mx-1 h-3.5 w-px bg-[#1F1F1D]/12" />
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-[#54534E] transition-colors hover:bg-[#FDF2F2] hover:text-[#B42318] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1F1F1D] whitespace-nowrap cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.8} />
            <span>Hapus Semua</span>
          </button>
        </div>
      </div>

      <ol
        data-testid="pdf-queue-list"
        className="overflow-hidden rounded-xl border border-[#1F1F1D]/10 bg-[#FAF9F6] divide-y divide-[#1F1F1D]/8"
      >
        {items.map((item, index) => {
          const isDragged = dragIndex === index;
          const isDropTarget = overIndex === index && dragIndex !== null && dragIndex !== index;
          const isEditing = editingId === item.id;
          const orderLabel = String(index + 1).padStart(2, '0');

          return (
            <li
              key={item.id}
              draggable={!isEditing}
              onDragStart={(e) => handleRowDragStart(e, index)}
              onDragOver={(e) => handleRowDragOver(e, index)}
              onDrop={(e) => handleRowDrop(e, index)}
              onDragEnd={handleRowDragEnd}
              data-testid="pdf-queue-item"
              className={`relative flex flex-col gap-2.5 px-4 py-3.5 transition-colors duration-150 sm:flex-row sm:items-center sm:gap-3 ${
                isDragged
                  ? 'opacity-45 bg-[#EEEDE7]'
                  : 'hover:bg-[#F5F4F0]/70'
              } ${isDropTarget ? 'bg-[#EEEDE7]/80' : ''}`}
            >
              {isDropTarget && (
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-3 h-0.5 bg-[#0B6CFE] ${
                    dragIndex !== null && dragIndex < index ? 'bottom-0' : 'top-0'
                  }`}
                />
              )}

              <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                <div
                  aria-hidden="true"
                  title="Seret untuk mengubah urutan"
                  className="flex h-8 w-5 shrink-0 items-center justify-center text-[#76746D] cursor-grab active:cursor-grabbing"
                >
                  <GripVertical className="h-4 w-4" strokeWidth={1.8} />
                </div>

                <span className="w-6 shrink-0 text-sm font-semibold text-[#0B6CFE] tabular-nums select-none">
                  {orderLabel}
                </span>

                <div className="min-w-0 flex-1">
                  {isEditing ? (
                    <div className="flex items-center gap-2">
                      <div className="flex flex-1 items-center rounded-md border border-[#0B6CFE] bg-[#FAF9F6] px-2.5 py-1">
                        <input
                          type="text"
                          value={draftName}
                          onChange={(e) => setDraftName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              commitEdit(item.id, item.displayName);
                            } else if (e.key === 'Escape') {
                              cancelEdit();
                            }
                          }}
                          aria-label={`Ubah nama ${item.displayName}`}
                          autoFocus
                          className="w-full min-w-0 bg-transparent text-sm font-medium text-[#1F1F1D] focus:outline-none"
                        />
                        <span className="ml-1 shrink-0 text-xs text-[#76746D] select-none">.pdf</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => commitEdit(item.id, item.displayName)}
                        aria-label={`Simpan nama ${item.displayName}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#242422] text-[#F5F4F0] hover:bg-[#353531] cursor-pointer"
                      >
                        <Check className="h-4 w-4" strokeWidth={2} />
                      </button>
                      <button
                        type="button"
                        onClick={cancelEdit}
                        aria-label="Batal ubah nama"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#1F1F1D]/15 text-[#54534E] hover:bg-[#EEEDE7] cursor-pointer"
                      >
                        <X className="h-4 w-4" strokeWidth={2} />
                      </button>
                    </div>
                  ) : (
                    <>
                      <p className="truncate text-[15px] font-medium text-[#1F1F1D] leading-snug">
                        {item.displayName}
                      </p>
                      <p className="mt-0.5 text-xs text-[#76746D] tabular-nums whitespace-nowrap">
                        <span>{item.pageCount} halaman</span>
                        <span aria-hidden="true" className="mx-1.5">·</span>
                        <span>{formatFileSize(item.sizeBytes)}</span>
                      </p>
                    </>
                  )}
                </div>
              </div>

              {!isEditing && (
                <div className="flex shrink-0 items-center justify-end gap-1 pl-12 sm:pl-0">
                  <button
                    type="button"
                    onClick={() => onMoveStep(index, 'up')}
                    disabled={index === 0}
                    aria-label={`Naikkan ${item.displayName}`}
                    title="Geser ke atas"
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-[#54534E] transition-colors hover:bg-[#EEEDE7] hover:text-[#1F1F1D] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1F1F1D] disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
                  >
                    <ArrowUp className="h-4 w-4" strokeWidth={1.8} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onMoveStep(index, 'down')}
                    disabled={index === items.length - 1}
                    aria-label={`Turunkan ${item.displayName}`}
                    title="Geser ke bawah"
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-[#54534E] transition-colors hover:bg-[#EEEDE7] hover:text-[#1F1F1D] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1F1F1D] disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
                  >
                    <ArrowDown className="h-4 w-4" strokeWidth={1.8} />
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(item)}
                    aria-label={`Ubah label ${item.displayName}`}
                    title="Ubah nama label"
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-[#54534E] transition-colors hover:bg-[#EEEDE7] hover:text-[#1F1F1D] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1F1F1D] cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" strokeWidth={1.8} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.id)}
                    aria-label={`Hapus ${item.displayName}`}
                    title="Hapus file"
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-[#54534E] transition-colors hover:bg-[#FDF2F2] hover:text-[#B42318] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1F1F1D] cursor-pointer"
                  >
                    <X className="h-4 w-4" strokeWidth={1.8} />
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <p className="mt-2.5 text-xs text-[#76746D]">
        Tip: Seret baris dokumen atau gunakan tombol panah untuk mengatur urutan halaman pada PDF hasil.
      </p>
    </section>
  );
};
