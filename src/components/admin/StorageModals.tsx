/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { SmartImage } from '../common/SmartImage';
import {
  X,
  Upload,
  Check,
  AlertTriangle,
  Loader2,
  Copy,
  ExternalLink,
  RefreshCw,
  Trash2,
  FolderInput,
  FileText,
  Image as ImageIcon,
  Lock,
  Globe,
} from 'lucide-react';
import {
  StorageBucketInfo,
  StorageEntry,
  SIGNED_URL_EXPIRY_OPTIONS,
  SignedUrlExpiryPreset,
  storageService,
  formatBytes,
  normalizeStoragePath,
  getFileExtension,
  buildNonConflictingFilename,
} from '../../services/storageService';

function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.className = 'fixed opacity-0 pointer-events-none';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

/* ═══════════════════════════════════════════════════════════════════════════
   1. UPLOAD FILES MODAL (Multi-file, Drag & Drop, Conflict Resolution)
   ═══════════════════════════════════════════════════════════════════════════ */

type QueueItemStatus =
  | 'ready'
  | 'invalid'
  | 'uploading'
  | 'conflict'
  | 'uploaded'
  | 'replaced'
  | 'skipped'
  | 'error';

interface UploadQueueItem {
  localId: string;
  file: File;
  targetName: string;
  status: QueueItemStatus;
  message?: string;
}

export interface StorageUploadModalProps {
  isOpen: boolean;
  bucket: StorageBucketInfo;
  currentFolder: string;
  existingFileNames: Set<string>;
  onClose: () => void;
  onUploaded: () => void;
}

export const StorageUploadModal: React.FC<StorageUploadModalProps> = ({
  isOpen,
  bucket,
  currentFolder,
  existingFileNames,
  onClose,
  onUploaded,
}) => {
  const [subfolder, setSubfolder] = useState('');
  const [queue, setQueue] = useState<UploadQueueItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessingBatch, setIsProcessingBatch] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [didMutateStorage, setDidMutateStorage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSubfolder('');
      setQueue([]);
      setIsDragging(false);
      setIsProcessingBatch(false);
      setResolvingId(null);
      setDidMutateStorage(false);
    }
  }, [isOpen]);

  const handleFinishAndClose = useCallback(() => {
    if (isProcessingBatch || resolvingId) return;
    if (didMutateStorage) {
      onUploaded();
    }
    onClose();
  }, [isProcessingBatch, resolvingId, didMutateStorage, onUploaded, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isProcessingBatch && !resolvingId) {
        handleFinishAndClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isProcessingBatch, resolvingId, handleFinishAndClose]);

  if (!isOpen) return null;

  const effectiveFolder = normalizeStoragePath(
    [currentFolder, subfolder].filter(Boolean).join('/')
  );

  const enqueueFiles = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    setQueue((prev) => {
      const seenInBatch = new Set<string>(prev.map((q) => q.targetName));
      const newItems: UploadQueueItem[] = incoming.map((file) => {
        const validationErr = storageService.validateUploadCandidate(file, bucket);
        const isKnownConflict =
          !validationErr &&
          ((!subfolder.trim() && existingFileNames.has(file.name)) ||
            seenInBatch.has(file.name));

        seenInBatch.add(file.name);

        return {
          localId: `${file.name}_${file.size}_${Math.random().toString(36).slice(2, 8)}`,
          file,
          targetName: file.name,
          status: validationErr ? 'invalid' : isKnownConflict ? 'conflict' : 'ready',
          message: validationErr
            ? validationErr
            : isKnownConflict
              ? `A file named "${file.name}" already exists in this folder or upload queue. Choose Replace, Save as Copy, or Skip.`
              : undefined,
        };
      });
      return [...prev, ...newItems];
    });
  };

  const handleUploadReadyItems = async () => {
    if (isProcessingBatch) return;
    const readyItems = queue.filter((item) => item.status === 'ready');
    if (readyItems.length === 0) return;

    setIsProcessingBatch(true);
    let anySuccess = false;

    for (const item of readyItems) {
      setQueue((prev) =>
        prev.map((q) =>
          q.localId === item.localId ? { ...q, status: 'uploading', message: 'Uploading…' } : q
        )
      );

      const destinationPath = effectiveFolder
        ? `${effectiveFolder}/${item.targetName}`
        : item.targetName;

      const res = await storageService.uploadFile(bucket, destinationPath, item.file);

      if (res.status === 'uploaded') {
        anySuccess = true;
        setQueue((prev) =>
          prev.map((q) =>
            q.localId === item.localId
              ? { ...q, status: 'uploaded', message: `Uploaded to ${res.path}` }
              : q
          )
        );
      } else if (res.status === 'conflict') {
        setQueue((prev) =>
          prev.map((q) =>
            q.localId === item.localId
              ? {
                  ...q,
                  status: 'conflict',
                  message:
                    res.error ||
                    `File already exists at "${destinationPath}". Choose Replace or Save as Copy.`,
                }
              : q
          )
        );
      } else {
        setQueue((prev) =>
          prev.map((q) =>
            q.localId === item.localId
              ? { ...q, status: 'error', message: res.error || 'Upload failed.' }
              : q
          )
        );
      }
    }

    if (anySuccess) {
      setDidMutateStorage(true);
      onUploaded();
    }
    setIsProcessingBatch(false);
  };

  const handleResolveConflictReplace = async (item: UploadQueueItem) => {
    if (resolvingId || isProcessingBatch) return;
    setResolvingId(item.localId);

    const destinationPath = effectiveFolder
      ? `${effectiveFolder}/${item.targetName}`
      : item.targetName;

    const res = await storageService.replaceFile(bucket, destinationPath, item.file);
    if (res.success) {
      setDidMutateStorage(true);
      onUploaded();
      setQueue((prev) =>
        prev.map((q) =>
          q.localId === item.localId
            ? { ...q, status: 'replaced', message: `Replaced existing file at ${res.path}` }
            : q
        )
      );
    } else {
      setQueue((prev) =>
        prev.map((q) =>
          q.localId === item.localId
            ? { ...q, status: 'error', message: res.error || 'Failed to replace file.' }
            : q
        )
      );
    }

    setResolvingId(null);
  };

  const handleResolveConflictCopy = async (item: UploadQueueItem) => {
    if (resolvingId || isProcessingBatch) return;
    setResolvingId(item.localId);

    const knownSet = new Set<string>(existingFileNames);
    queue.forEach((q) => knownSet.add(q.targetName));
    const uniqueName = buildNonConflictingFilename(item.targetName, knownSet);
    const destinationPath = effectiveFolder ? `${effectiveFolder}/${uniqueName}` : uniqueName;

    const res = await storageService.uploadFile(bucket, destinationPath, item.file);
    if (res.status === 'uploaded') {
      setDidMutateStorage(true);
      onUploaded();
      setQueue((prev) =>
        prev.map((q) =>
          q.localId === item.localId
            ? {
                ...q,
                targetName: uniqueName,
                status: 'uploaded',
                message: `Saved copy as ${res.path}`,
              }
            : q
        )
      );
    } else {
      setQueue((prev) =>
        prev.map((q) =>
          q.localId === item.localId
            ? { ...q, status: 'error', message: res.error || 'Failed to upload copy.' }
            : q
        )
      );
    }

    setResolvingId(null);
  };

  const handleSkipItem = (localId: string) => {
    setQueue((prev) =>
      prev.map((q) =>
        q.localId === localId ? { ...q, status: 'skipped', message: 'Skipped by administrator.' } : q
      )
    );
  };

  const handleRemoveFromQueue = (localId: string) => {
    setQueue((prev) => prev.filter((q) => q.localId !== localId));
  };

  const readyCount = queue.filter((q) => q.status === 'ready').length;
  const completedCount = queue.filter(
    (q) => q.status === 'uploaded' || q.status === 'replaced'
  ).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs"
      onClick={handleFinishAndClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="storage-upload-dialog-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[#FFFDF7] border-2 border-[#542E10] rounded-2xl shadow-[0_16px_40px_rgba(30,14,4,0.45)] overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Dialog Header */}
        <div className="px-5 py-4 bg-[#FAF0D4] border-b border-[#D6BC90] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="storage-upload-dialog-title"
              className="font-display text-lg sm:text-xl text-[#381E0A] truncate"
            >
              Upload Files to {bucket.name}
            </h2>
            <p className="text-xs text-[#6B492B] font-semibold truncate mt-0.5">
              Destination: /{effectiveFolder || '(bucket root)'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleFinishAndClose}
            disabled={isProcessingBatch || Boolean(resolvingId)}
            aria-label="Close upload dialog"
            className="w-9 h-9 rounded-xl bg-[#FFFDF7] hover:bg-[#F3E2BD] border border-[#CBB38B] text-[#4A2408] flex items-center justify-center cursor-pointer disabled:opacity-50 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Dialog Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {/* Optional Subfolder Target */}
          <div>
            <label
              htmlFor="storage-upload-subfolder"
              className="block text-xs font-bold text-[#381E0A] mb-1"
            >
              Optional Subfolder (leave blank to upload directly into /{currentFolder || 'root'})
            </label>
            <input
              id="storage-upload-subfolder"
              type="text"
              value={subfolder}
              onChange={(e) => setSubfolder(e.target.value)}
              disabled={isProcessingBatch}
              placeholder="e.g. 2026-editorial or covers"
              className="w-full bg-white text-[#381E0A] placeholder-[#9C7955] text-sm font-semibold px-3 py-2 rounded-xl border border-[#CBB38B] focus:outline-none focus:border-[#2F8FE0]"
            />
          </div>

          {/* Drag-and-Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                enqueueFiles(e.dataTransfer.files);
              }
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`rounded-xl border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${
              isDragging
                ? 'border-[#2F8FE0] bg-[#EEF7FF]'
                : 'border-[#CBB38B] bg-[#FAF5E8] hover:bg-[#F5EBD4]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              onChange={(e) => {
                if (e.target.files) {
                  enqueueFiles(e.target.files);
                  e.target.value = '';
                }
              }}
              className="hidden"
            />
            <Upload className="w-7 h-7 text-[#8B5226] mx-auto mb-2" />
            <div className="text-sm font-bold text-[#381E0A]">
              Drop files here or click to browse
            </div>
            <div className="text-xs text-[#6B492B] mt-1">
              Max size: {formatBytes(bucket.fileSizeLimit ?? 15 * 1024 * 1024)}
              {bucket.allowedMimeTypes && bucket.allowedMimeTypes.length > 0
                ? ` · Allowed: ${bucket.allowedMimeTypes.join(', ')}`
                : ' · Existing files are never overwritten without confirmation'}
            </div>
          </div>

          {/* Selected Files Queue */}
          {queue.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-[#5C3210]">
                <span>
                  Selected Files ({queue.length})
                  {completedCount > 0 ? ` · ${completedCount} completed` : ''}
                </span>
                {!isProcessingBatch && !resolvingId && (
                  <button
                    type="button"
                    onClick={() => setQueue([])}
                    className="text-[#8B5226] hover:text-[#381E0A] underline cursor-pointer"
                  >
                    Clear list
                  </button>
                )}
              </div>

              <div className="divide-y divide-[#E6D5B8] border border-[#D6BC90] rounded-xl bg-white overflow-hidden">
                {queue.map((item) => (
                  <div key={item.localId} className="p-3 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="text-xs sm:text-sm font-bold text-[#381E0A] truncate">
                          {item.targetName}
                        </div>
                        <div className="text-[11px] text-[#7C471E]">
                          {formatBytes(item.file.size)}
                          {' · '}
                          {item.file.type || getFileExtension(item.file.name).toUpperCase() || 'File'}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 text-xs font-bold">
                        {item.status === 'ready' && (
                          <>
                            <span className="text-[#6B492B]">Ready</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveFromQueue(item.localId)}
                              disabled={isProcessingBatch}
                              aria-label={`Remove ${item.targetName}`}
                              className="p-1 text-[#8C6B4E] hover:text-[#381E0A] cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        {item.status === 'uploading' && (
                          <span className="inline-flex items-center gap-1.5 text-[#146FBF]">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Uploading</span>
                          </span>
                        )}
                        {(item.status === 'uploaded' || item.status === 'replaced') && (
                          <span className="inline-flex items-center gap-1 text-[#2A7513]">
                            <Check className="w-4 h-4" />
                            <span>{item.status === 'replaced' ? 'Replaced' : 'Uploaded'}</span>
                          </span>
                        )}
                        {item.status === 'skipped' && (
                          <span className="text-[#8C6B4E]">Skipped</span>
                        )}
                        {(item.status === 'error' || item.status === 'invalid') && (
                          <span className="text-red-700">Failed</span>
                        )}
                        {item.status === 'conflict' && (
                          <span className="text-amber-800">Conflict</span>
                        )}
                      </div>
                    </div>

                    {item.message && (
                      <div
                        className={`text-xs leading-relaxed ${
                          item.status === 'error' || item.status === 'invalid'
                            ? 'text-red-700 font-semibold'
                            : item.status === 'conflict'
                              ? 'text-amber-900 font-semibold'
                              : 'text-[#6B492B]'
                        }`}
                      >
                        {item.message}
                      </div>
                    )}

                    {/* Explicit Conflict Actions */}
                    {item.status === 'conflict' && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={Boolean(resolvingId) || isProcessingBatch}
                          onClick={() => handleResolveConflictReplace(item)}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-700 hover:bg-amber-800 text-white cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
                        >
                          {resolvingId === item.localId ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <RefreshCw className="w-3.5 h-3.5" />
                          )}
                          <span>Replace Existing File</span>
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(resolvingId) || isProcessingBatch}
                          onClick={() => handleResolveConflictCopy(item)}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#146FBF] hover:bg-[#0D4F8B] text-white cursor-pointer disabled:opacity-50"
                        >
                          Save as Copy
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(resolvingId) || isProcessingBatch}
                          onClick={() => handleSkipItem(item.localId)}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#FAF0D4] hover:bg-[#EFE0B9] text-[#4A2408] border border-[#CBB38B] cursor-pointer disabled:opacity-50"
                        >
                          Skip
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Dialog Footer */}
        <div className="px-5 py-3.5 bg-[#FAF0D4] border-t border-[#D6BC90] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={handleFinishAndClose}
            disabled={isProcessingBatch || Boolean(resolvingId)}
            className="game-btn-wood text-xs !min-h-[38px] !py-2 !px-4 disabled:opacity-50"
          >
            {completedCount > 0 && readyCount === 0 ? 'Done' : 'Close'}
          </button>

          {readyCount > 0 && (
            <button
              type="button"
              onClick={handleUploadReadyItems}
              disabled={isProcessingBatch || Boolean(resolvingId)}
              className="game-btn-blue text-xs !min-h-[38px] !py-2 !px-5 inline-flex items-center gap-2 disabled:opacity-50"
            >
              {isProcessingBatch ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Uploading…</span>
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  <span>Upload {readyCount} {readyCount === 1 ? 'File' : 'Files'}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   2. FILE DETAILS, URL, REPLACE & RENAME/MOVE MODAL
   ═══════════════════════════════════════════════════════════════════════════ */

type DetailPanelTab = 'url' | 'replace' | 'move';

export interface StorageFileDetailsModalProps {
  entry: StorageEntry | null;
  bucket: StorageBucketInfo;
  onClose: () => void;
  onMutated: (updatedPath?: string) => void;
  onRequestDelete: (entry: StorageEntry) => void;
}

export const StorageFileDetailsModal: React.FC<StorageFileDetailsModalProps> = ({
  entry,
  bucket,
  onClose,
  onMutated,
  onRequestDelete,
}) => {
  const [activeSection, setActiveSection] = useState<DetailPanelTab>('url');
  const [previewNonce, setPreviewNonce] = useState<string>('');
  const [previewLoadFailed, setPreviewLoadFailed] = useState(false);

  // URL states
  const [signedExpiry, setSignedExpiry] = useState<SignedUrlExpiryPreset>(3600);
  const [generatedSignedUrl, setGeneratedSignedUrl] = useState<string | null>(null);
  const [signedExpiresAt, setSignedExpiresAt] = useState<string | null>(null);
  const [generatingSigned, setGeneratingSigned] = useState(false);
  const [signedError, setSignedError] = useState<string | null>(null);
  const [copyFeedback, setCopyFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Replace states
  const [replacementFile, setReplacementFile] = useState<File | null>(null);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [replaceFeedback, setReplaceFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Rename / Move states
  const [destinationPath, setDestinationPath] = useState('');
  const [confirmMove, setConfirmMove] = useState(false);
  const [moving, setMoving] = useState(false);
  const [moveFeedback, setMoveFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!entry) return;
    setActiveSection('url');
    setPreviewNonce('');
    setPreviewLoadFailed(false);
    setGeneratedSignedUrl(null);
    setSignedExpiresAt(null);
    setSignedError(null);
    setCopyFeedback(null);
    setReplacementFile(null);
    setConfirmReplace(false);
    setReplaceFeedback(null);
    setDestinationPath(entry.fullPath);
    setConfirmMove(false);
    setMoveFeedback(null);
  }, [entry]);

  useEffect(() => {
    if (!entry) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !replacing && !moving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [entry, replacing, moving, onClose]);

  if (!entry || entry.kind !== 'file') return null;

  const isPublicBucket = bucket.accessState === 'public';
  const publicUrl = isPublicBucket
    ? storageService.getPublicUrl(bucket.id, entry.fullPath)
    : null;
  const fallbackPublicCandidateUrl =
    bucket.accessState === 'unknown'
      ? storageService.getPublicUrl(bucket.id, entry.fullPath)
      : null;

  const displayPreviewUrl = entry.isImage
    ? isPublicBucket
      ? storageService.getPublicUrl(bucket.id, entry.fullPath, previewNonce || undefined)
      : generatedSignedUrl || entry.previewUrl
    : null;

  const handleCopy = async (url: string, label: string) => {
    const ok = await copyTextSafe(url);
    setCopyFeedback({
      ok,
      text: ok
        ? `${label} copied to clipboard.`
        : 'Clipboard access was blocked by the browser. Select and copy the URL text manually.',
    });
    setTimeout(() => setCopyFeedback(null), 3500);
  };

  const handleGenerateSignedUrl = async () => {
    setGeneratingSigned(true);
    setSignedError(null);
    const res = await storageService.createSignedUrl(bucket.id, entry.fullPath, signedExpiry);
    setGeneratingSigned(false);

    if (res.error || !res.signedUrl) {
      setSignedError(res.error || 'Could not generate signed URL.');
      return;
    }

    setGeneratedSignedUrl(res.signedUrl);
    setSignedExpiresAt(res.expiresAtIso);
    setPreviewLoadFailed(false);
  };

  const currentExt = getFileExtension(entry.name);
  const replacementExt = replacementFile ? getFileExtension(replacementFile.name) : '';
  const hasExtensionMismatch = Boolean(
    replacementFile && currentExt && replacementExt && currentExt !== replacementExt
  );

  const handleReplaceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replacementFile || !confirmReplace || replacing) return;

    setReplacing(true);
    setReplaceFeedback(null);

    const res = await storageService.replaceFile(bucket, entry.fullPath, replacementFile);
    setReplacing(false);

    if (!res.success) {
      setReplaceFeedback({
        ok: false,
        text: res.error || 'Failed to replace file.',
      });
      return;
    }

    setPreviewNonce(String(Date.now()));
    setPreviewLoadFailed(false);
    setReplacementFile(null);
    setConfirmReplace(false);
    setReplaceFeedback({
      ok: true,
      text: `Successfully replaced "${entry.fullPath}". Note: browsers or CDNs may cache the previous version briefly.`,
    });
    onMutated(entry.fullPath);
  };

  const normalizedDest = normalizeStoragePath(destinationPath);
  const isMoveUnchanged = normalizedDest === entry.fullPath;

  const handleMoveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmMove || isMoveUnchanged || moving) return;

    setMoving(true);
    setMoveFeedback(null);

    const res = await storageService.moveOrRenameFile(bucket.id, entry.fullPath, normalizedDest);
    setMoving(false);

    if (!res.success) {
      setMoveFeedback({
        ok: false,
        text: res.error || 'Failed to rename or move file.',
      });
      return;
    }

    onMutated(res.newPath);
    onClose();
  };

  const activeOpenUrl = isPublicBucket ? publicUrl : generatedSignedUrl || entry.previewUrl;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs"
      onClick={() => {
        if (!replacing && !moving) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="storage-file-details-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[#FFFDF7] border-2 border-[#542E10] rounded-2xl shadow-[0_16px_40px_rgba(30,14,4,0.45)] overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-[#FAF0D4] border-b border-[#D6BC90] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="storage-file-details-title"
              className="font-display text-lg sm:text-xl text-[#381E0A] break-all leading-snug"
            >
              {entry.name}
            </h2>
            <div className="text-xs text-[#6B492B] font-semibold mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>Bucket: {bucket.name}</span>
              <span aria-hidden="true">·</span>
              <span>
                {bucket.accessState === 'public'
                  ? 'Public bucket'
                  : bucket.accessState === 'private'
                    ? 'Private bucket'
                    : 'Access status unverified'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{formatBytes(entry.sizeBytes)}</span>
              {entry.mimeType && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{entry.mimeType}</span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={replacing || moving}
            aria-label="Close file details"
            className="w-9 h-9 rounded-xl bg-[#FFFDF7] hover:bg-[#F3E2BD] border border-[#CBB38B] text-[#4A2408] flex items-center justify-center cursor-pointer disabled:opacity-50 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {/* Preview Box */}
          <div className="rounded-xl border border-[#D6BC90] bg-[#F5EBD6] p-3 flex flex-col items-center justify-center min-h-[160px] max-h-[280px] overflow-hidden">
            {entry.isImage && displayPreviewUrl && !previewLoadFailed ? (
              <SmartImage
                src={displayPreviewUrl}
                alt={entry.name}
                allowRetry
                wrapperClassName="w-full h-[250px] rounded-lg"
                className="w-full h-full object-contain rounded-lg"
              />
            ) : (
              <div className="py-6 text-center text-[#6B492B]">
                {entry.isImage ? (
                  <ImageIcon className="w-10 h-10 mx-auto mb-2 text-[#8B5226]" />
                ) : (
                  <FileText className="w-10 h-10 mx-auto mb-2 text-[#8B5226]" />
                )}
                <div className="text-xs font-bold text-[#381E0A]">
                  {entry.isImage
                    ? 'Generate a signed URL below to preview this private image'
                    : `${entry.mimeType || getFileExtension(entry.name).toUpperCase() || 'Binary'} file`}
                </div>
              </div>
            )}
          </div>

          {/* Compact Metadata Summary */}
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs border-y border-[#E6D5B8] py-3">
            <div>
              <dt className="text-[#7C471E] font-semibold">Object Path</dt>
              <dd className="font-mono font-bold text-[#381E0A] break-all mt-0.5">{entry.fullPath}</dd>
            </div>
            <div>
              <dt className="text-[#7C471E] font-semibold">Last Modified</dt>
              <dd className="font-bold text-[#381E0A] mt-0.5">{formatDateTime(entry.updatedAt)}</dd>
            </div>
          </dl>

          {/* Segmented Section Tabs */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#FAF0D4] border border-[#D6BC90]">
            <button
              type="button"
              onClick={() => setActiveSection('url')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeSection === 'url'
                  ? 'bg-[#FFFDF7] text-[#381E0A] shadow-2xs border border-[#CBB38B]'
                  : 'text-[#6B492B] hover:text-[#381E0A]'
              }`}
            >
              URL &amp; Access
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('replace')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeSection === 'replace'
                  ? 'bg-[#FFFDF7] text-[#381E0A] shadow-2xs border border-[#CBB38B]'
                  : 'text-[#6B492B] hover:text-[#381E0A]'
              }`}
            >
              Replace File
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('move')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeSection === 'move'
                  ? 'bg-[#FFFDF7] text-[#381E0A] shadow-2xs border border-[#CBB38B]'
                  : 'text-[#6B492B] hover:text-[#381E0A]'
              }`}
            >
              Rename / Move
            </button>
          </div>

          {/* SECTION 1: URL & ACCESS */}
          {activeSection === 'url' && (
            <div className="space-y-4">
              {isPublicBucket && publicUrl ? (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#2A7513]">
                    <Globe className="w-4 h-4 shrink-0" />
                    <span>Public Object URL · Remains valid while bucket is public and path is unchanged</span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-white border border-[#CBB38B] font-mono text-xs text-[#381E0A] break-all select-all">
                    {publicUrl}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleCopy(publicUrl, 'Public URL')}
                      className="game-btn-blue text-xs !min-h-[38px] !py-2 !px-4 inline-flex items-center gap-1.5"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Public URL</span>
                    </button>

                    <a
                      href={publicUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="game-btn-wood text-xs !min-h-[38px] !py-2 !px-4 inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{entry.isImage ? 'Open Image' : 'Open File'}</span>
                    </a>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-start gap-2 text-xs font-semibold text-[#6B492B]">
                    <Lock className="w-4 h-4 text-[#8B5226] shrink-0 mt-0.5" />
                    <span>
                      {bucket.accessState === 'private'
                        ? 'This bucket is private. Generate a temporary signed URL with a finite expiration window. Signed URLs expire automatically and must not be used as permanent public links.'
                        : 'Bucket visibility metadata could not be read from storage.buckets. Generate a temporary signed URL for guaranteed authorized access, or use the public URL below only if this bucket is configured as Public.'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-end gap-2.5">
                    <div>
                      <label
                        htmlFor="signed-url-expiry-select"
                        className="block text-xs font-bold text-[#381E0A] mb-1"
                      >
                        Signed URL Expiration
                      </label>
                      <select
                        id="signed-url-expiry-select"
                        value={signedExpiry}
                        onChange={(e) => setSignedExpiry(Number(e.target.value) as SignedUrlExpiryPreset)}
                        className="bg-white text-[#381E0A] text-xs font-bold px-3 py-2 rounded-xl border border-[#CBB38B] min-h-[38px]"
                      >
                        {SIGNED_URL_EXPIRY_OPTIONS.map((opt) => (
                          <option key={opt.seconds} value={opt.seconds}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={handleGenerateSignedUrl}
                      disabled={generatingSigned}
                      className="game-btn-blue text-xs !min-h-[38px] !py-2 !px-4 inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      {generatingSigned ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Lock className="w-3.5 h-3.5" />
                      )}
                      <span>Generate Signed URL</span>
                    </button>
                  </div>

                  {signedError && (
                    <div className="text-xs font-semibold text-red-700">{signedError}</div>
                  )}

                  {generatedSignedUrl && (
                    <div className="space-y-2 pt-1">
                      <div className="text-xs font-bold text-amber-900">
                        Temporary Signed URL · Expires {formatDateTime(signedExpiresAt)} (not permanent)
                      </div>
                      <div className="p-2.5 rounded-xl bg-white border border-[#CBB38B] font-mono text-xs text-[#381E0A] break-all select-all">
                        {generatedSignedUrl}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopy(generatedSignedUrl, 'Temporary signed URL')}
                          className="game-btn-blue text-xs !min-h-[36px] !py-1.5 !px-3.5 inline-flex items-center gap-1.5"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Signed URL</span>
                        </button>
                        <a
                          href={generatedSignedUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="game-btn-wood text-xs !min-h-[36px] !py-1.5 !px-3.5 inline-flex items-center gap-1.5"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>{entry.isImage ? 'Open Image' : 'Open File'}</span>
                        </a>
                      </div>
                    </div>
                  )}

                  {fallbackPublicCandidateUrl && (
                    <div className="pt-3 border-t border-[#E6D5B8] space-y-2">
                      <div className="text-xs font-bold text-[#5C3210]">
                        Public Path Format (works only if bucket &ldquo;{bucket.name}&rdquo; is Public)
                      </div>
                      <div className="p-2 rounded-xl bg-white border border-[#D6BC90] font-mono text-xs text-[#381E0A] break-all select-all">
                        {fallbackPublicCandidateUrl}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopy(fallbackPublicCandidateUrl, 'Public URL')}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#FAF0D4] hover:bg-[#EFE0B9] text-[#381E0A] border border-[#CBB38B] cursor-pointer inline-flex items-center gap-1.5"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Public URL</span>
                        </button>
                        {activeOpenUrl && (
                          <a
                            href={fallbackPublicCandidateUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#FAF0D4] hover:bg-[#EFE0B9] text-[#381E0A] border border-[#CBB38B] inline-flex items-center gap-1.5"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Test Open</span>
                          </a>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {copyFeedback && (
                <div
                  role="status"
                  className={`text-xs font-bold ${
                    copyFeedback.ok ? 'text-[#2A7513]' : 'text-red-700'
                  }`}
                >
                  {copyFeedback.text}
                </div>
              )}
            </div>
          )}

          {/* SECTION 2: REPLACE EXISTING FILE (KEEP SAME PATH) */}
          {activeSection === 'replace' && (
            <form onSubmit={handleReplaceSubmit} className="space-y-3.5">
              <div className="text-xs text-[#5C3210] leading-relaxed">
                Upload a new file to overwrite <strong className="font-mono">{entry.fullPath}</strong> in place while keeping its destination path and public URL unchanged.
              </div>

              <div>
                <label
                  htmlFor="storage-replace-file-input"
                  className="block text-xs font-bold text-[#381E0A] mb-1"
                >
                  Select Replacement File
                </label>
                <input
                  id="storage-replace-file-input"
                  type="file"
                  onChange={(e) => {
                    setReplacementFile(e.target.files?.[0] || null);
                    setReplaceFeedback(null);
                  }}
                  disabled={replacing}
                  className="w-full text-xs text-[#381E0A] file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border file:border-[#CBB38B] file:bg-[#FAF0D4] file:text-xs file:font-bold file:text-[#381E0A] hover:file:bg-[#EFE0B9] file:cursor-pointer"
                />
              </div>

              {hasExtensionMismatch && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900 font-semibold">
                  Notice: Selected file has extension &ldquo;.{replacementExt}&rdquo;, while the destination path ends with &ldquo;.{currentExt}&rdquo;. The destination path name (<span className="font-mono">{entry.name}</span>) will remain unchanged.
                </div>
              )}

              <label className="flex items-start gap-2.5 text-xs font-semibold text-[#381E0A] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={confirmReplace}
                  onChange={(e) => setConfirmReplace(e.target.checked)}
                  disabled={!replacementFile || replacing}
                  className="mt-0.5 rounded border-[#8B5226]"
                />
                <span>
                  I confirm overwriting <strong className="font-mono">{entry.fullPath}</strong>. Any articles, banners, or member profiles referencing this path will display the new file once cached copies refresh.
                </span>
              </label>

              {replaceFeedback && (
                <div
                  className={`text-xs font-bold ${
                    replaceFeedback.ok ? 'text-[#2A7513]' : 'text-red-700'
                  }`}
                >
                  {replaceFeedback.text}
                </div>
              )}

              <div>
                <button
                  type="submit"
                  disabled={!replacementFile || !confirmReplace || replacing}
                  className="game-btn-blue text-xs !min-h-[38px] !py-2 !px-5 inline-flex items-center gap-2 disabled:opacity-50"
                >
                  {replacing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Replacing…</span>
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-4 h-4" />
                      <span>Replace File at Same Path</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* SECTION 3: RENAME OR MOVE FILE */}
          {activeSection === 'move' && (
            <form onSubmit={handleMoveSubmit} className="space-y-3.5">
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 leading-relaxed">
                <strong className="font-bold">URL Change Warning:</strong> Renaming or moving a file changes its storage path and URL. Database records in published articles, background banners, projects, portfolio items, or The Imaginers member profiles are <strong>not</strong> rewritten automatically and may show broken images if they reference <span className="font-mono">{entry.fullPath}</span>.
              </div>

              <div>
                <label
                  htmlFor="storage-move-dest-input"
                  className="block text-xs font-bold text-[#381E0A] mb-1"
                >
                  New Destination Path in &ldquo;{bucket.name}&rdquo;
                </label>
                <input
                  id="storage-move-dest-input"
                  type="text"
                  value={destinationPath}
                  onChange={(e) => {
                    setDestinationPath(e.target.value);
                    setMoveFeedback(null);
                  }}
                  disabled={moving}
                  placeholder="folder/new-filename.png"
                  className="w-full bg-white text-[#381E0A] font-mono text-xs sm:text-sm font-semibold px-3 py-2 rounded-xl border border-[#CBB38B] focus:outline-none focus:border-[#2F8FE0]"
                />
              </div>

              <label className="flex items-start gap-2.5 text-xs font-semibold text-[#381E0A] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={confirmMove}
                  onChange={(e) => setConfirmMove(e.target.checked)}
                  disabled={isMoveUnchanged || moving}
                  className="mt-0.5 rounded border-[#8B5226]"
                />
                <span>
                  I understand moving <strong className="font-mono">{entry.fullPath}</strong> to{' '}
                  <strong className="font-mono">{normalizedDest || '…'}</strong> changes its URL and will not automatically update existing site references.
                </span>
              </label>

              {moveFeedback && (
                <div
                  className={`text-xs font-bold ${
                    moveFeedback.ok ? 'text-[#2A7513]' : 'text-red-700'
                  }`}
                >
                  {moveFeedback.text}
                </div>
              )}

              <div>
                <button
                  type="submit"
                  disabled={isMoveUnchanged || !confirmMove || moving}
                  className="game-btn-blue text-xs !min-h-[38px] !py-2 !px-5 inline-flex items-center gap-2 disabled:opacity-50"
                >
                  {moving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Moving…</span>
                    </>
                  ) : (
                    <>
                      <FolderInput className="w-4 h-4" />
                      <span>Confirm Rename / Move</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-[#FAF0D4] border-t border-[#D6BC90] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onRequestDelete(entry);
            }}
            disabled={replacing || moving}
            className="px-3.5 py-2 rounded-xl text-xs font-bold text-red-800 bg-red-50 hover:bg-red-100 border border-red-300 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete File…</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            disabled={replacing || moving}
            className="game-btn-wood text-xs !min-h-[38px] !py-2 !px-4 disabled:opacity-50"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   3. DELETE CONFIRMATION MODAL
   ═══════════════════════════════════════════════════════════════════════════ */

export interface StorageDeleteConfirmModalProps {
  entry: StorageEntry | null;
  bucket: StorageBucketInfo;
  onClose: () => void;
  onDeleted: (deletedPath: string) => void;
}

export const StorageDeleteConfirmModal: React.FC<StorageDeleteConfirmModalProps> = ({
  entry,
  bucket,
  onClose,
  onDeleted,
}) => {
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    setDeleting(false);
    setDeleteError(null);
  }, [entry]);

  useEffect(() => {
    if (!entry) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [entry, deleting, onClose]);

  if (!entry || entry.kind !== 'file') return null;

  const handleConfirmDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    setDeleteError(null);

    const res = await storageService.deleteFile(bucket.id, entry.fullPath);
    setDeleting(false);

    if (!res.success) {
      setDeleteError(res.error || 'Failed to delete file.');
      return;
    }

    onDeleted(entry.fullPath);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs"
      onClick={() => {
        if (!deleting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="storage-delete-dialog-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-[#FFFDF7] border-2 border-[#542E10] rounded-2xl shadow-[0_16px_40px_rgba(30,14,4,0.45)] overflow-hidden"
      >
        <div className="px-5 py-4 bg-[#FAF0D4] border-b border-[#D6BC90] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertTriangle className="w-5 h-5 text-red-700 shrink-0" />
            <h2
              id="storage-delete-dialog-title"
              className="font-display text-lg text-[#381E0A] truncate"
            >
              Confirm File Deletion
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            aria-label="Cancel deletion"
            className="w-8 h-8 rounded-lg bg-[#FFFDF7] hover:bg-[#F3E2BD] border border-[#CBB38B] text-[#4A2408] flex items-center justify-center cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3.5 text-xs sm:text-sm text-[#381E0A]">
          <p className="font-semibold leading-relaxed">
            Permanently delete this file from Supabase Storage?
          </p>

          <div className="p-3 rounded-xl bg-[#FAF5E8] border border-[#D6BC90] space-y-1 text-xs">
            <div>
              <span className="font-semibold text-[#7C471E]">Bucket: </span>
              <span className="font-mono font-bold text-[#381E0A]">{bucket.name}</span>
            </div>
            <div>
              <span className="font-semibold text-[#7C471E]">File Name: </span>
              <span className="font-mono font-bold text-[#381E0A] break-all">{entry.name}</span>
            </div>
            <div>
              <span className="font-semibold text-[#7C471E]">Full Path: </span>
              <span className="font-mono font-bold text-[#381E0A] break-all">{entry.fullPath}</span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 font-semibold leading-relaxed">
            This action cannot be undone. Deleting this file will break any published articles, inline article figures, hero banners, projects, portfolio entries, or The Imaginers member profiles that reference its URL.
          </div>

          {deleteError && (
            <div role="alert" className="text-xs font-bold text-red-700 leading-relaxed">
              {deleteError}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 bg-[#FAF0D4] border-t border-[#D6BC90] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="game-btn-wood text-xs !min-h-[38px] !py-2 !px-4 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirmDelete}
            disabled={deleting}
            className="px-4 py-2 min-h-[38px] rounded-xl text-xs font-display tracking-wide bg-red-700 hover:bg-red-800 text-white border-2 border-red-950 shadow-[0_3px_0_#450A0A] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {deleting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Deleting…</span>
              </>
            ) : (
              <>
                <Trash2 className="w-4 h-4" />
                <span>Delete Permanently</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
