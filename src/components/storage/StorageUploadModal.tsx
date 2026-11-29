/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FolderPlus,
  Loader2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { StorageBucketSummary } from '../../types';
import {
  buildNonConflictingFileName,
  DEFAULT_MAX_UPLOAD_BYTES,
  formatStorageBytes,
  inferMimeTypeFromName,
  joinStoragePath,
  storageManagerService,
  validateStorageObjectPath,
} from '../../services/storageManagerService';

type ConflictStrategy = 'skip' | 'replace' | 'keep_both';
type UploadItemStatus =
  | 'ready'
  | 'invalid'
  | 'uploading'
  | 'uploaded'
  | 'replaced'
  | 'skipped'
  | 'conflict_error'
  | 'error';

interface QueuedUploadItem {
  localId: string;
  file: File;
  mimeType: string;
  hasExistingConflict: boolean;
  conflictStrategy: ConflictStrategy;
  renamedFileName: string;
  validationError: string | null;
  status: UploadItemStatus;
  resultMessage: string | null;
}

export interface StorageUploadModalProps {
  isOpen: boolean;
  bucket: StorageBucketSummary | null;
  currentFolder: string;
  initialFiles?: File[];
  onClose: () => void;
  onUploadCompleted: (summary: { uploadedCount: number; targetFolder: string }) => void;
}

export const StorageUploadModal: React.FC<StorageUploadModalProps> = ({
  isOpen,
  bucket,
  currentFolder,
  initialFiles,
  onClose,
  onUploadCompleted,
}) => {
  const [subfolderInput, setSubfolderInput] = useState('');
  const [items, setItems] = useState<QueuedUploadItem[]>([]);
  const [isCheckingConflicts, setIsCheckingConflicts] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragActive, setIsDragActive] = useState(false);
  const [batchSummary, setBatchSummary] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSubfolderInput('');
      setItems([]);
      setIsCheckingConflicts(false);
      setIsUploading(false);
      setIsDragActive(false);
      setBatchSummary(null);
    }
  }, [isOpen, bucket?.id, currentFolder]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isUploading) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isUploading, onClose]);

  const subfolderCheck = validateStorageObjectPath(subfolderInput, { allowEmpty: true });
  const effectiveDestinationFolder = subfolderCheck.valid
    ? joinStoragePath(currentFolder, subfolderCheck.normalized)
    : currentFolder;

  const maxAllowedBytes =
    bucket?.fileSizeLimit && bucket.fileSizeLimit > 0
      ? bucket.fileSizeLimit
      : DEFAULT_MAX_UPLOAD_BYTES;

  // Re-evaluate existing filename conflicts whenever target folder or queued items change
  useEffect(() => {
    if (!isOpen || !bucket || items.length === 0 || !subfolderCheck.valid || isUploading) {
      return;
    }

    let cancelled = false;
    const candidateNames = items.map((it) => it.file.name);

    setIsCheckingConflicts(true);
    storageManagerService
      .findExistingFileConflicts(bucket.id, effectiveDestinationFolder, candidateNames)
      .then((conflictSet) => {
        if (cancelled) return;
        setItems((prev) =>
          prev.map((item) => {
            if (item.status === 'uploaded' || item.status === 'replaced') return item;
            const hasConflict = conflictSet.has(item.file.name);
            return {
              ...item,
              hasExistingConflict: hasConflict,
            };
          })
        );
      })
      .finally(() => {
        if (!cancelled) setIsCheckingConflicts(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, bucket?.id, effectiveDestinationFolder, subfolderCheck.valid, items.length]);

  useEffect(() => {
    if (isOpen && bucket && initialFiles && initialFiles.length > 0) {
      appendFiles(initialFiles);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialFiles, bucket?.id]);

  if (!isOpen || !bucket) return null;

  function validateSingleClientFile(file: File): string | null {
    if (!file.name || !file.name.trim()) {
      return 'File must have a valid name.';
    }
    const nameCheck = validateStorageObjectPath(file.name);
    if (!nameCheck.valid) {
      return nameCheck.error || 'Invalid file name.';
    }
    if (file.size === 0) {
      return 'Empty (0-byte) files cannot be uploaded.';
    }
    if (file.size > maxAllowedBytes) {
      return `Exceeds max size (${formatStorageBytes(maxAllowedBytes)}).`;
    }
    if (bucket && Array.isArray(bucket.allowedMimeTypes) && bucket.allowedMimeTypes.length > 0) {
      const resolvedMime = (file.type || inferMimeTypeFromName(file.name)).toLowerCase();
      const allowed = bucket.allowedMimeTypes.some((pattern) => {
        const p = pattern.toLowerCase().trim();
        return p.endsWith('/*') ? resolvedMime.startsWith(p.slice(0, -1)) : resolvedMime === p;
      });
      if (!allowed) {
        return `MIME "${resolvedMime}" not allowed in this bucket.`;
      }
    }
    return null;
  }

  function appendFiles(incomingFiles: FileList | File[]) {
    const fileArray = Array.from(incomingFiles);
    if (fileArray.length === 0) return;
    setBatchSummary(null);

    setItems((prev) => {
      const existingSignatures = new Set(
        prev.map((p) => `${p.file.name}:${p.file.size}:${p.file.lastModified}`)
      );

      const additions: QueuedUploadItem[] = [];
      for (const file of fileArray) {
        const sig = `${file.name}:${file.size}:${file.lastModified}`;
        if (existingSignatures.has(sig)) continue;
        existingSignatures.add(sig);

        const validationError = validateSingleClientFile(file);
        additions.push({
          localId: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          file,
          mimeType: file.type || inferMimeTypeFromName(file.name),
          hasExistingConflict: false,
          conflictStrategy: 'skip',
          renamedFileName: buildNonConflictingFileName(file.name),
          validationError,
          status: validationError ? 'invalid' : 'ready',
          resultMessage: validationError,
        });
      }
      return [...prev, ...additions];
    });
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
    if (isUploading) return;
    if (e.dataTransfer?.files?.length) {
      appendFiles(e.dataTransfer.files);
    }
  };

  const updateConflictStrategy = (localId: string, strategy: ConflictStrategy) => {
    setItems((prev) =>
      prev.map((item) =>
        item.localId === localId
          ? {
              ...item,
              conflictStrategy: strategy,
              status: item.validationError ? 'invalid' : 'ready',
              resultMessage: item.validationError,
            }
          : item
      )
    );
  };

  const removeQueuedItem = (localId: string) => {
    if (isUploading) return;
    setItems((prev) => prev.filter((item) => item.localId !== localId));
  };

  const handleStartUpload = async () => {
    if (isUploading || !subfolderCheck.valid || items.length === 0) return;

    setIsUploading(true);
    setBatchSummary(null);

    let successCount = 0;
    let skippedCount = 0;
    let failedCount = 0;

    for (const item of items) {
      if (item.status === 'uploaded' || item.status === 'replaced') {
        continue;
      }

      if (item.validationError) {
        failedCount += 1;
        continue;
      }

      if (item.hasExistingConflict && item.conflictStrategy === 'skip') {
        skippedCount += 1;
        setItems((prev) =>
          prev.map((p) =>
            p.localId === item.localId
              ? {
                  ...p,
                  status: 'skipped',
                  resultMessage: 'Skipped to avoid overwriting existing file.',
                }
              : p
          )
        );
        continue;
      }

      const finalFileName =
        item.hasExistingConflict && item.conflictStrategy === 'keep_both'
          ? item.renamedFileName
          : item.file.name;

      const allowOverwrite =
        item.hasExistingConflict && item.conflictStrategy === 'replace';

      const targetPath = joinStoragePath(effectiveDestinationFolder, finalFileName);

      setItems((prev) =>
        prev.map((p) =>
          p.localId === item.localId
            ? { ...p, status: 'uploading', resultMessage: `Uploading to ${targetPath}...` }
            : p
        )
      );

      const res = await storageManagerService.uploadSingleFile({
        bucketId: bucket.id,
        targetPath,
        file: item.file,
        allowOverwrite,
        maxSizeBytes: maxAllowedBytes,
        allowedMimeTypes: bucket.allowedMimeTypes,
      });

      if (res.ok) {
        successCount += 1;
        setItems((prev) =>
          prev.map((p) =>
            p.localId === item.localId
              ? {
                  ...p,
                  status: res.wasReplaced ? 'replaced' : 'uploaded',
                  resultMessage: res.wasReplaced
                    ? `Replaced existing file at ${res.fullPath}`
                    : `Uploaded to ${res.fullPath}`,
                }
              : p
          )
        );
      } else if (res.isConflict) {
        failedCount += 1;
        setItems((prev) =>
          prev.map((p) =>
            p.localId === item.localId
              ? {
                  ...p,
                  hasExistingConflict: true,
                  status: 'conflict_error',
                  resultMessage: res.error || 'File already exists. Choose how to handle conflict.',
                }
              : p
          )
        );
      } else {
        failedCount += 1;
        setItems((prev) =>
          prev.map((p) =>
            p.localId === item.localId
              ? {
                  ...p,
                  status: 'error',
                  resultMessage: res.error || 'Upload failed.',
                }
              : p
          )
        );
      }
    }

    setIsUploading(false);

    const parts: string[] = [];
    if (successCount > 0) parts.push(`${successCount} uploaded`);
    if (skippedCount > 0) parts.push(`${skippedCount} skipped`);
    if (failedCount > 0) parts.push(`${failedCount} failed`);
    setBatchSummary(parts.join(' · ') || 'No files processed.');

    if (successCount > 0) {
      onUploadCompleted({
        uploadedCount: successCount,
        targetFolder: effectiveDestinationFolder,
      });
    }
  };

  const pendingActionableCount = items.filter(
    (i) => !i.validationError && i.status !== 'uploaded' && i.status !== 'replaced'
  ).length;

  const conflictCount = items.filter(
    (i) => i.hasExistingConflict && i.status !== 'uploaded' && i.status !== 'replaced'
  ).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#1F130A]/60 backdrop-blur-[2px]"
      onClick={() => {
        if (!isUploading) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="storage-upload-modal-title"
        className="w-full max-w-2xl bg-[#FCF9F3] border border-[#DFD2BD] rounded-xl shadow-[0_24px_60px_rgba(20,11,5,0.32)] overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-[#FAF6EE] border-b border-[#DFD2BD] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3
              id="storage-upload-modal-title"
              className="font-display text-base sm:text-lg font-medium text-[#1F130A] truncate"
            >
              Upload Files to Supabase Storage
            </h3>
            <div className="text-xs text-[#7E6248] font-mono truncate mt-0.5">
              Bucket: <span className="font-semibold text-[#1F130A]">{bucket.id}</span> &middot;
              Folder:{' '}
              <span className="font-semibold text-[#1F130A]">
                /{effectiveDestinationFolder || '(root)'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isUploading}
            aria-label="Close upload dialog"
            className="w-8 h-8 rounded-lg border border-[#DFD2BD] bg-white hover:bg-[#F0E7D6] disabled:opacity-50 text-[#593E28] hover:text-[#1F130A] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
          {/* Optional Nested Subfolder Input */}
          <div>
            <label
              htmlFor="storage-upload-subfolder"
              className="flex items-center gap-1.5 text-xs font-semibold text-[#3B2818] mb-1.5"
            >
              <FolderPlus className="w-3.5 h-3.5 text-[#9A3B16]" />
              <span>Optional Nested Subfolder</span>
            </label>
            <input
              id="storage-upload-subfolder"
              type="text"
              value={subfolderInput}
              disabled={isUploading}
              onChange={(e) => setSubfolderInput(e.target.value)}
              placeholder={
                currentFolder
                  ? `Relative to /${currentFolder} (leave blank for current folder)`
                  : 'e.g. banners or covers/2026 (leave blank for bucket root)'
              }
              className="w-full bg-white text-[#1F130A] placeholder-[#9B8269] text-xs sm:text-sm font-mono px-3 py-2 rounded-lg border border-[#D5C5AC] focus:outline-none focus:border-[#9A3B16] disabled:opacity-60"
            />
            {!subfolderCheck.valid && (
              <p className="text-xs text-[#991B1B] mt-1">{subfolderCheck.error}</p>
            )}
          </div>

          {/* Drag & Drop Zone */}
          <div
            onDragEnter={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!isUploading) setIsDragActive(true);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!isUploading) setIsDragActive(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsDragActive(false);
            }}
            onDrop={handleDrop}
            className={`rounded-xl border-2 border-dashed p-5 sm:p-6 text-center transition-colors ${
              isDragActive
                ? 'border-[#9A3B16] bg-[#F7ECE3]'
                : 'border-[#CBB89D] bg-[#FAF6EE] hover:border-[#9A3B16]/70'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              disabled={isUploading}
              onChange={(e) => {
                if (e.target.files) {
                  appendFiles(e.target.files);
                  e.target.value = '';
                }
              }}
              className="hidden"
            />
            <div className="w-10 h-10 rounded-lg bg-white border border-[#DFD2BD] text-[#9A3B16] flex items-center justify-center mx-auto mb-2.5">
              <Upload className="w-4 h-4" />
            </div>
            <p className="text-xs sm:text-sm font-semibold text-[#1F130A]">
              Drag and drop files here, or{' '}
              <button
                type="button"
                disabled={isUploading}
                onClick={() => fileInputRef.current?.click()}
                className="text-[#9A3B16] hover:text-[#7B2D0F] underline cursor-pointer disabled:opacity-50"
              >
                browse your device
              </button>
            </p>
            <p className="text-[11px] text-[#7E6248] mt-1">
              Max file size: {formatStorageBytes(maxAllowedBytes)}
              {Array.isArray(bucket.allowedMimeTypes) && bucket.allowedMimeTypes.length > 0
                ? ` · Allowed types: ${bucket.allowedMimeTypes.join(', ')}`
                : ' · Existing files are never overwritten without confirmation'}
            </p>
          </div>

          {/* Conflict Advisory */}
          {conflictCount > 0 && (
            <div className="p-3 rounded-lg bg-[#FFFBEB] border border-[#F5D589] text-[#78350F] text-xs flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-[#5C2808]">
                  {conflictCount} filename {conflictCount === 1 ? 'conflict' : 'conflicts'} detected
                  in /{effectiveDestinationFolder || '(root)'}:
                </span>{' '}
                Files default to <strong>Skip</strong> so live assets are never overwritten
                accidentally. Select <strong>Replace existing</strong> or{' '}
                <strong>Keep both (rename)</strong> per file if intended.
              </div>
            </div>
          )}

          {/* Queued File List */}
          {items.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#593E28]">
                <span className="font-semibold">
                  Selected Files ({items.length})
                  {isCheckingConflicts && (
                    <span className="ml-2 font-normal text-[#8A6D53]">
                      (Checking existing filenames...)
                    </span>
                  )}
                </span>
                {!isUploading && (
                  <button
                    type="button"
                    onClick={() => {
                      setItems([]);
                      setBatchSummary(null);
                    }}
                    className="text-xs text-[#8A6D53] hover:text-[#1F130A] cursor-pointer"
                  >
                    Clear list
                  </button>
                )}
              </div>

              <div className="rounded-lg border border-[#DFD2BD] bg-white divide-y divide-[#EFE6D5]">
                {items.map((item) => (
                  <div key={item.localId} className="p-3 space-y-2">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="font-mono text-xs font-medium text-[#1F130A] break-all">
                          {item.file.name}
                        </div>
                        <div className="text-[11px] text-[#7E6248] mt-0.5">
                          {item.mimeType} &middot; {formatStorageBytes(item.file.size)}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {item.status === 'uploading' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9A3B16]">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            Uploading
                          </span>
                        )}
                        {(item.status === 'uploaded' || item.status === 'replaced') && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2D6A4F]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {item.status === 'replaced' ? 'Replaced' : 'Uploaded'}
                          </span>
                        )}
                        {item.status === 'skipped' && (
                          <span className="text-[11px] font-semibold text-[#8A6D53]">Skipped</span>
                        )}
                        {(item.status === 'error' ||
                          item.status === 'invalid' ||
                          item.status === 'conflict_error') && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#991B1B]">
                            <AlertCircle className="w-3.5 h-3.5" />
                            {item.status === 'conflict_error' ? 'Conflict' : 'Failed'}
                          </span>
                        )}

                        {!isUploading &&
                          item.status !== 'uploaded' &&
                          item.status !== 'replaced' && (
                            <button
                              type="button"
                              onClick={() => removeQueuedItem(item.localId)}
                              aria-label={`Remove ${item.file.name} from upload queue`}
                              className="p-1 rounded hover:bg-[#F3ECE0] text-[#8A6D53] hover:text-[#991B1B] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                      </div>
                    </div>

                    {/* Explicit Per-File Conflict Resolution */}
                    {item.hasExistingConflict &&
                      item.status !== 'uploaded' &&
                      item.status !== 'replaced' && (
                        <div className="p-2.5 rounded-md bg-[#FAF6EE] border border-[#E5D9C5] space-y-1.5">
                          <div className="text-[11px] font-semibold text-[#78350F]">
                            "{item.file.name}" already exists in this folder. Choose action:
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              disabled={isUploading}
                              onClick={() => updateConflictStrategy(item.localId, 'skip')}
                              className={`px-2.5 py-1 rounded text-[11px] font-semibold border cursor-pointer transition-colors ${
                                item.conflictStrategy === 'skip'
                                  ? 'bg-[#1F130A] text-[#FCF9F3] border-[#1F130A]'
                                  : 'bg-white text-[#3B2818] border-[#D5C5AC] hover:bg-[#F3ECE0]'
                              }`}
                            >
                              Skip file
                            </button>
                            <button
                              type="button"
                              disabled={isUploading}
                              onClick={() => updateConflictStrategy(item.localId, 'keep_both')}
                              className={`px-2.5 py-1 rounded text-[11px] font-semibold border cursor-pointer transition-colors ${
                                item.conflictStrategy === 'keep_both'
                                  ? 'bg-[#1F130A] text-[#FCF9F3] border-[#1F130A]'
                                  : 'bg-white text-[#3B2818] border-[#D5C5AC] hover:bg-[#F3ECE0]'
                              }`}
                            >
                              Keep both ({item.renamedFileName})
                            </button>
                            <button
                              type="button"
                              disabled={isUploading}
                              onClick={() => updateConflictStrategy(item.localId, 'replace')}
                              className={`px-2.5 py-1 rounded text-[11px] font-semibold border cursor-pointer transition-colors ${
                                item.conflictStrategy === 'replace'
                                  ? 'bg-[#9A3B16] text-white border-[#9A3B16]'
                                  : 'bg-white text-[#9A3B16] border-[#E0B8A4] hover:bg-[#FDF4EF]'
                              }`}
                            >
                              Replace existing file
                            </button>
                          </div>
                          {item.conflictStrategy === 'replace' && (
                            <p className="text-[11px] text-[#9A3B16]">
                              Will overwrite {joinStoragePath(effectiveDestinationFolder, item.file.name)} in-place.
                            </p>
                          )}
                        </div>
                      )}

                    {item.resultMessage && (
                      <div
                        className={`text-[11px] break-all ${
                          item.status === 'uploaded' || item.status === 'replaced'
                            ? 'text-[#2D6A4F]'
                            : item.status === 'error' ||
                                item.status === 'invalid' ||
                                item.status === 'conflict_error'
                              ? 'text-[#991B1B]'
                              : 'text-[#7E6248]'
                        }`}
                      >
                        {item.resultMessage}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {batchSummary && (
            <div className="p-3 rounded-lg bg-[#F3ECE0] border border-[#D5C5AC] text-xs font-medium text-[#1F130A]">
              Upload summary: {batchSummary}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-[#FAF6EE] border-t border-[#DFD2BD] flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] text-[#7E6248]">
            Target bucket: <strong className="text-[#1F130A]">{bucket.id}</strong> (
            {bucket.accessMode === 'public'
              ? 'Public'
              : bucket.accessMode === 'private'
                ? 'Private'
                : 'Restricted metadata'}
            )
          </span>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isUploading}
              className="px-4 py-2 rounded-lg bg-[#F3ECE0] hover:bg-[#E7DDD0] disabled:opacity-50 border border-[#D5C5AC] text-[#1F130A] text-xs font-semibold cursor-pointer transition-colors"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleStartUpload}
              disabled={
                isUploading ||
                isCheckingConflicts ||
                !subfolderCheck.valid ||
                pendingActionableCount === 0
              }
              className="px-4 py-2 rounded-lg bg-[#1F130A] hover:bg-[#352112] disabled:opacity-50 text-[#FCF9F3] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              {isUploading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Uploading...</span>
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    Upload {pendingActionableCount > 0 ? `(${pendingActionableCount})` : 'Files'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
