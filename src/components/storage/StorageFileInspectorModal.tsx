/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { SmartImage } from '../common/SmartImage';
import {
  AlertTriangle,
  ArrowRightLeft,
  Check,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  Info,
  Loader2,
  Lock,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { StorageBucketSummary, StorageObjectEntry } from '../../types';
import {
  DEFAULT_MAX_UPLOAD_BYTES,
  extractExtension,
  formatStorageBytes,
  getParentFolderPath,
  inferMimeTypeFromName,
  joinStoragePath,
  storageManagerService,
  validateStorageObjectPath,
} from '../../services/storageManagerService';

type InspectorTab = 'details' | 'replace' | 'move';

const SIGNED_URL_EXPIRY_OPTIONS = [
  { label: '15 minutes', seconds: 900 },
  { label: '1 hour', seconds: 3600 },
  { label: '24 hours', seconds: 86400 },
  { label: '7 days', seconds: 604800 },
] as const;

async function copyTextSafe(value: string): Promise<boolean> {
  if (!value) return false;
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Fallback below for restricted iframe contexts
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.setAttribute('readonly', 'true');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return '—';
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return iso;
  return new Date(parsed).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export interface StorageFileInspectorModalProps {
  isOpen: boolean;
  bucket: StorageBucketSummary | null;
  entry: StorageObjectEntry | null;
  privatePreviewUrl?: string | null;
  onClose: () => void;
  onRequestDelete: (entry: StorageObjectEntry) => void;
  onFileReplaced: (entry: StorageObjectEntry, cacheBustToken: number) => void;
  onFileMoved: (oldPath: string, newPath: string) => void;
}

export const StorageFileInspectorModal: React.FC<StorageFileInspectorModalProps> = ({
  isOpen,
  bucket,
  entry,
  privatePreviewUrl,
  onClose,
  onRequestDelete,
  onFileReplaced,
  onFileMoved,
}) => {
  const [activeTab, setActiveTab] = useState<InspectorTab>('details');
  const [previewCacheBust, setPreviewCacheBust] = useState<number>(0);
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null);
  const [previewLoadFailed, setPreviewLoadFailed] = useState(false);

  // Copy feedback
  const [copyFeedback, setCopyFeedback] = useState<{
    target: 'url' | 'path';
    ok: boolean;
    message: string;
  } | null>(null);

  // Private signed URL generator state
  const [signedExpirySeconds, setSignedExpirySeconds] = useState<number>(3600);
  const [generatedSignedUrl, setGeneratedSignedUrl] = useState<string | null>(null);
  const [generatedSignedExpiresAt, setGeneratedSignedExpiresAt] = useState<string | null>(null);
  const [generatingSignedUrl, setGeneratingSignedUrl] = useState(false);
  const [signedUrlError, setSignedUrlError] = useState<string | null>(null);

  // Replace file state
  const [replaceFile, setReplaceFile] = useState<File | null>(null);
  const [replaceConfirmed, setReplaceConfirmed] = useState(false);
  const [isReplacing, setIsReplacing] = useState(false);
  const [replaceNotice, setReplaceNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);

  // Rename / Move state
  const [targetMovePath, setTargetMovePath] = useState('');
  const [moveConfirmed, setMoveConfirmed] = useState(false);
  const [isMoving, setIsMoving] = useState(false);
  const [moveError, setMoveError] = useState<string | null>(null);

  const isBusy = isReplacing || isMoving || generatingSignedUrl;

  useEffect(() => {
    if (isOpen && entry) {
      setActiveTab('details');
      setDimensions(null);
      setPreviewLoadFailed(false);
      setCopyFeedback(null);
      setGeneratedSignedUrl(null);
      setGeneratedSignedExpiresAt(null);
      setSignedUrlError(null);
      setReplaceFile(null);
      setReplaceConfirmed(false);
      setReplaceNotice(null);
      setTargetMovePath(entry.fullPath);
      setMoveConfirmed(false);
      setMoveError(null);
    }
  }, [isOpen, entry?.fullPath, bucket?.id]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isBusy) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isBusy, onClose]);

  if (!isOpen || !bucket || !entry) return null;

  const isPublicBucket = bucket.accessMode === 'public';
  const publicUrl = isPublicBucket
    ? storageManagerService.getPublicFileUrl(bucket.id, entry.fullPath)
    : null;

  const activePreviewUrl = (() => {
    const base = isPublicBucket
      ? publicUrl
      : generatedSignedUrl || privatePreviewUrl || null;
    if (!base) return null;
    if (previewCacheBust > 0 && isPublicBucket) {
      const sep = base.includes('?') ? '&' : '?';
      return `${base}${sep}v=${previewCacheBust}`;
    }
    return base;
  })();

  const triggerCopy = async (value: string, target: 'url' | 'path', label: string) => {
    const ok = await copyTextSafe(value);
    setCopyFeedback({
      target,
      ok,
      message: ok ? `Copied ${label}` : 'Clipboard permission denied — select and copy manually.',
    });
    setTimeout(() => {
      setCopyFeedback((curr) => (curr?.target === target ? null : curr));
    }, 3000);
  };

  const handleGenerateSignedUrl = async () => {
    setGeneratingSignedUrl(true);
    setSignedUrlError(null);

    const res = await storageManagerService.createSignedFileUrl(
      bucket.id,
      entry.fullPath,
      signedExpirySeconds
    );

    setGeneratingSignedUrl(false);

    if (!res.ok || !res.signedUrl) {
      setSignedUrlError(res.error || 'Could not generate temporary signed URL.');
      return;
    }

    setGeneratedSignedUrl(res.signedUrl);
    setGeneratedSignedExpiresAt(res.expiresAtIso);
  };

  const maxAllowedBytes =
    bucket.fileSizeLimit && bucket.fileSizeLimit > 0
      ? bucket.fileSizeLimit
      : DEFAULT_MAX_UPLOAD_BYTES;

  const replacementExtMismatch = (() => {
    if (!replaceFile) return null;
    const origExt = entry.extension.toLowerCase();
    const nextExt = extractExtension(replaceFile.name).toLowerCase();
    if (origExt && nextExt && origExt !== nextExt) {
      return `The current storage path ends with ".${origExt}", whereas the selected replacement file is ".${nextExt}" (${replaceFile.type || inferMimeTypeFromName(replaceFile.name)}). Replacing keeps the ".${origExt}" path name.`;
    }
    return null;
  })();

  const handleConfirmReplace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replaceFile || !replaceConfirmed || isReplacing) return;

    setIsReplacing(true);
    setReplaceNotice(null);

    const res = await storageManagerService.replaceExistingFile({
      bucketId: bucket.id,
      targetPath: entry.fullPath,
      file: replaceFile,
      maxSizeBytes: maxAllowedBytes,
      allowedMimeTypes: bucket.allowedMimeTypes,
    });

    setIsReplacing(false);

    if (!res.ok) {
      setReplaceNotice({
        type: 'error',
        text: res.error || 'Failed to replace file.',
      });
      return;
    }

    const token = Date.now();
    setPreviewCacheBust(token);
    setPreviewLoadFailed(false);
    setReplaceFile(null);
    setReplaceConfirmed(false);
    setReplaceNotice({
      type: 'success',
      text: `Successfully replaced file content at "${entry.fullPath}".`,
    });
    onFileReplaced(entry, token);
  };

  const moveValidation = validateStorageObjectPath(targetMovePath);
  const isMoveUnchanged = moveValidation.valid && moveValidation.normalized === entry.fullPath;

  const handleConfirmMove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moveValidation.valid || isMoveUnchanged || !moveConfirmed || isMoving) return;

    setIsMoving(true);
    setMoveError(null);

    const res = await storageManagerService.renameOrMoveFile({
      bucketId: bucket.id,
      fromPath: entry.fullPath,
      toPath: moveValidation.normalized,
    });

    setIsMoving(false);

    if (!res.ok) {
      setMoveError(res.error || 'Failed to rename or move file.');
      return;
    }

    onFileMoved(entry.fullPath, res.newPath);
  };

  const parentDir = getParentFolderPath(entry.fullPath);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#1F130A]/60 backdrop-blur-[2px]"
      onClick={() => {
        if (!isBusy) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="storage-inspector-title"
        className="w-full max-w-3xl bg-[#FCF9F3] border border-[#DFD2BD] rounded-xl shadow-[0_24px_60px_rgba(20,11,5,0.34)] overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="px-5 py-4 bg-[#FAF6EE] border-b border-[#DFD2BD] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3
              id="storage-inspector-title"
              className="font-display text-base sm:text-lg font-medium text-[#1F130A] truncate"
              title={entry.name}
            >
              {entry.name}
            </h3>
            <div className="text-[11px] font-mono text-[#7E6248] truncate mt-0.5">
              {bucket.id} / {entry.fullPath}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            aria-label="Close file details"
            className="w-8 h-8 rounded-lg border border-[#DFD2BD] bg-white hover:bg-[#F0E7D6] disabled:opacity-50 text-[#593E28] hover:text-[#1F130A] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 bg-[#FAF6EE] border-b border-[#DFD2BD] flex items-center gap-1 overflow-x-auto shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('details')}
            className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'details'
                ? 'border-[#9A3B16] text-[#1F130A]'
                : 'border-transparent text-[#7E6248] hover:text-[#1F130A]'
            }`}
          >
            Overview &amp; URL
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('replace')}
            className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'replace'
                ? 'border-[#9A3B16] text-[#1F130A]'
                : 'border-transparent text-[#7E6248] hover:text-[#1F130A]'
            }`}
          >
            Replace File
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('move')}
            className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'move'
                ? 'border-[#9A3B16] text-[#1F130A]'
                : 'border-transparent text-[#7E6248] hover:text-[#1F130A]'
            }`}
          >
            Rename / Move
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-5">
          {/* TAB 1: OVERVIEW & URL */}
          {activeTab === 'details' && (
            <>
              {/* Preview Frame */}
              <div className="rounded-xl border border-[#DFD2BD] bg-[#F3ECE0] p-4 flex flex-col items-center justify-center min-h-[180px]">
                {entry.isImage && activePreviewUrl && !previewLoadFailed ? (
                  <SmartImage
                    src={activePreviewUrl}
                    alt={entry.name}
                    allowRetry
                    wrapperClassName="w-full h-64 rounded"
                    onLoad={(e) => {
                      const img = e.currentTarget;
                      if (img.naturalWidth && img.naturalHeight) {
                        setDimensions({ width: img.naturalWidth, height: img.naturalHeight });
                      }
                    }}
                    className="w-full h-full object-contain rounded border border-[#DFD2BD]/70 bg-white/70"
                  />
                ) : entry.isImage && !isPublicBucket && !activePreviewUrl ? (
                  <div className="text-center space-y-2 py-4">
                    <Lock className="w-6 h-6 text-[#8A6D53] mx-auto" />
                    <div className="text-xs font-semibold text-[#1F130A]">
                      Private Bucket Image
                    </div>
                    <p className="text-[11px] text-[#7E6248] max-w-sm">
                      Generate a temporary signed URL below to preview or open this private image.
                    </p>
                  </div>
                ) : (
                  <div className="text-center space-y-2 py-4">
                    <div className="w-12 h-12 rounded-xl bg-white border border-[#DFD2BD] text-[#9A3B16] flex items-center justify-center mx-auto">
                      <FileText className="w-6 h-6" />
                    </div>
                    <div className="text-xs font-semibold text-[#1F130A]">
                      {previewLoadFailed
                        ? 'Image preview could not be rendered'
                        : `${entry.extension ? entry.extension.toUpperCase() : 'Binary'} File`}
                    </div>
                    <div className="text-[11px] font-mono text-[#7E6248]">{entry.mimeType}</div>
                  </div>
                )}
              </div>

              {/* URL Section (Public vs Private Signed URL) */}
              <div className="rounded-xl border border-[#DFD2BD] bg-white p-4 space-y-3">
                {isPublicBucket && publicUrl ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Globe className="w-4 h-4 text-[#2D6A4F]" />
                        <span className="text-xs font-semibold text-[#1F130A]">
                          Public Object URL
                        </span>
                        <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-[#E8F3EE] text-[#2D6A4F] border border-[#BFE0D0]">
                          Permanent Public URL
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        readOnly
                        value={publicUrl}
                        onFocus={(e) => e.currentTarget.select()}
                        aria-label="Public object URL"
                        className="flex-1 bg-[#F7F2E8] text-[#1F130A] font-mono text-xs px-3 py-2 rounded-lg border border-[#D5C5AC] focus:outline-none"
                      />
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => triggerCopy(publicUrl, 'url', 'public URL')}
                          className="px-3 py-2 rounded-lg bg-[#1F130A] hover:bg-[#352112] text-[#FCF9F3] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          {copyFeedback?.target === 'url' && copyFeedback.ok ? (
                            <Check className="w-3.5 h-3.5 text-[#8AE5B0]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>Copy URL</span>
                        </button>
                        <a
                          href={publicUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-2 rounded-lg bg-[#F3ECE0] hover:bg-[#E7DDD0] border border-[#D5C5AC] text-[#1F130A] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Open</span>
                        </a>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Lock className="w-4 h-4 text-[#B45309]" />
                        <span className="text-xs font-semibold text-[#1F130A]">
                          Temporary Signed URL
                        </span>
                        <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-[#FFFBEB] text-[#92400E] border border-[#F5D589]">
                          Expiring Access Token
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-[#78350F] bg-[#FFFBEB] border border-[#F5D589] rounded-lg p-2.5 leading-relaxed">
                      This bucket is not marked public. Generated signed URLs expire automatically
                      after the selected duration and must <strong>not</strong> be used as permanent
                      image URLs in published articles, banners, or member profiles.
                    </p>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                      <select
                        value={signedExpirySeconds}
                        onChange={(e) => setSignedExpirySeconds(Number(e.target.value))}
                        aria-label="Signed URL expiration duration"
                        className="bg-white text-[#1F130A] text-xs font-medium px-3 py-2 rounded-lg border border-[#D5C5AC] focus:outline-none focus:border-[#9A3B16]"
                      >
                        {SIGNED_URL_EXPIRY_OPTIONS.map((opt) => (
                          <option key={opt.seconds} value={opt.seconds}>
                            Expires in {opt.label}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={handleGenerateSignedUrl}
                        disabled={generatingSignedUrl}
                        className="px-3.5 py-2 rounded-lg bg-[#1F130A] hover:bg-[#352112] disabled:opacity-50 text-[#FCF9F3] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        {generatingSignedUrl ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Generating...</span>
                          </>
                        ) : (
                          <>
                            <Clock className="w-3.5 h-3.5" />
                            <span>Generate Signed URL</span>
                          </>
                        )}
                      </button>
                    </div>

                    {signedUrlError && (
                      <div className="text-xs text-[#991B1B] bg-[#FDF2F2] border border-[#F2C6C6] rounded-lg p-2.5">
                        {signedUrlError}
                      </div>
                    )}

                    {generatedSignedUrl && (
                      <div className="space-y-2 pt-1">
                        <div className="text-[11px] font-mono text-[#92400E]">
                          Valid until: {formatTimestamp(generatedSignedExpiresAt)}
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            readOnly
                            value={generatedSignedUrl}
                            onFocus={(e) => e.currentTarget.select()}
                            aria-label="Temporary signed URL"
                            className="flex-1 bg-[#F7F2E8] text-[#1F130A] font-mono text-xs px-3 py-2 rounded-lg border border-[#D5C5AC] focus:outline-none"
                          />
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                triggerCopy(generatedSignedUrl, 'url', 'expiring signed URL')
                              }
                              className="px-3 py-2 rounded-lg bg-[#1F130A] hover:bg-[#352112] text-[#FCF9F3] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy Signed URL</span>
                            </button>
                            <a
                              href={generatedSignedUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-2 rounded-lg bg-[#F3ECE0] hover:bg-[#E7DDD0] border border-[#D5C5AC] text-[#1F130A] text-xs font-semibold inline-flex items-center gap-1.5"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>Open</span>
                            </a>
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )}

                {copyFeedback?.target === 'url' && (
                  <div
                    className={`text-xs font-medium ${
                      copyFeedback.ok ? 'text-[#2D6A4F]' : 'text-[#991B1B]'
                    }`}
                  >
                    {copyFeedback.message}
                  </div>
                )}
              </div>

              {/* Metadata Grid */}
              <div className="rounded-xl border border-[#DFD2BD] bg-white divide-y divide-[#EFE6D5] text-xs">
                <div className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="font-semibold text-[#593E28]">Storage Path</span>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-[#1F130A] break-all">{entry.fullPath}</span>
                    <button
                      type="button"
                      onClick={() => triggerCopy(entry.fullPath, 'path', 'storage path')}
                      className="px-2 py-1 rounded border border-[#D5C5AC] bg-[#FAF6EE] hover:bg-[#EFE6D5] text-[11px] font-semibold text-[#3B2818] shrink-0 cursor-pointer"
                    >
                      {copyFeedback?.target === 'path' && copyFeedback.ok ? 'Copied' : 'Copy Path'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#EFE6D5]">
                  <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#593E28]">Bucket</span>
                    <span className="font-mono text-[#1F130A]">
                      {bucket.id} ({bucket.accessMode})
                    </span>
                  </div>
                  <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#593E28]">MIME Type</span>
                    <span className="font-mono text-[#1F130A]">{entry.mimeType}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#EFE6D5]">
                  <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#593E28]">File Size</span>
                    <span className="font-mono text-[#1F130A]">
                      {formatStorageBytes(entry.sizeBytes)}
                      {typeof entry.sizeBytes === 'number'
                        ? ` (${entry.sizeBytes.toLocaleString()} B)`
                        : ''}
                    </span>
                  </div>
                  <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#593E28]">Image Dimensions</span>
                    <span className="font-mono text-[#1F130A]">
                      {dimensions ? `${dimensions.width} × ${dimensions.height} px` : '—'}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#EFE6D5]">
                  <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#593E28]">Last Modified</span>
                    <span className="font-mono text-[#1F130A]">
                      {formatTimestamp(entry.updatedAt)}
                    </span>
                  </div>
                  <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#593E28]">Created</span>
                    <span className="font-mono text-[#1F130A]">
                      {formatTimestamp(entry.createdAt)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#EFE6D5]">
                  <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#593E28]">Cache-Control</span>
                    <span className="font-mono text-[#1F130A]">{entry.cacheControl || '—'}</span>
                  </div>
                  <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#593E28]">ETag</span>
                    <span className="font-mono text-[#1F130A] truncate max-w-[180px]" title={entry.eTag || ''}>
                      {entry.eTag || '—'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2 text-[11px] text-[#7E6248]">
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#8A6D53]" />
                <span>
                  Object metadata fields are read-only in Supabase Storage client SDK. To update a
                  file&apos;s binary or Content-Type while preserving its URL, use the{' '}
                  <strong>Replace File</strong> tab.
                </span>
              </div>
            </>
          )}

          {/* TAB 2: REPLACE FILE AT SAME PATH */}
          {activeTab === 'replace' && (
            <form onSubmit={handleConfirmReplace} className="space-y-4">
              <div className="p-3.5 rounded-lg bg-[#FAF6EE] border border-[#DFD2BD] text-xs text-[#3B2818] space-y-1">
                <div className="font-semibold text-[#1F130A] flex items-center gap-1.5">
                  <RefreshCw className="w-3.5 h-3.5 text-[#9A3B16]" />
                  <span>In-Place Asset Replacement (Preserves Path &amp; Public URL)</span>
                </div>
                <p className="text-[#593E28] leading-relaxed">
                  Uploads a new file to{' '}
                  <code className="font-mono bg-white px-1.5 py-0.5 rounded border border-[#DFD2BD]">
                    {bucket.id}/{entry.fullPath}
                  </code>{' '}
                  using <code className="font-mono">upsert: true</code>. Existing database records
                  pointing to this URL remain intact, though browsers or CDNs may cache the previous
                  asset for up to its Cache-Control TTL (3600s).
                </p>
              </div>

              <div>
                <input
                  ref={replaceInputRef}
                  type="file"
                  disabled={isReplacing}
                  onChange={(e) => {
                    const picked = e.target.files?.[0] || null;
                    setReplaceFile(picked);
                    setReplaceConfirmed(false);
                    setReplaceNotice(null);
                  }}
                  className="hidden"
                />

                <div className="rounded-xl border-2 border-dashed border-[#CBB89D] bg-white p-5 text-center">
                  <button
                    type="button"
                    disabled={isReplacing}
                    onClick={() => replaceInputRef.current?.click()}
                    className="px-4 py-2 rounded-lg bg-[#F3ECE0] hover:bg-[#E7DDD0] border border-[#D5C5AC] text-[#1F130A] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#9A3B16]" />
                    <span>{replaceFile ? 'Choose Different File' : 'Select Replacement File'}</span>
                  </button>

                  {replaceFile && (
                    <div className="mt-3 text-xs text-[#1F130A] font-mono break-all">
                      Selected: <strong>{replaceFile.name}</strong> (
                      {replaceFile.type || inferMimeTypeFromName(replaceFile.name)} &middot;{' '}
                      {formatStorageBytes(replaceFile.size)})
                    </div>
                  )}
                </div>
              </div>

              {replacementExtMismatch && (
                <div className="p-3 rounded-lg bg-[#FFFBEB] border border-[#F5D589] text-[#78350F] text-xs flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                  <span>{replacementExtMismatch}</span>
                </div>
              )}

              {replaceFile && (
                <label className="flex items-start gap-2.5 p-3 rounded-lg bg-white border border-[#DFD2BD] text-xs text-[#3B2818] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={replaceConfirmed}
                    disabled={isReplacing}
                    onChange={(e) => setReplaceConfirmed(e.target.checked)}
                    className="mt-0.5 accent-[#9A3B16]"
                  />
                  <span>
                    I confirm overwriting{' '}
                    <strong className="font-mono text-[#1F130A]">{entry.fullPath}</strong> in bucket{' '}
                    <strong className="font-mono text-[#1F130A]">{bucket.id}</strong> and understand
                    live pages using this URL will serve the new file once caches revalidate.
                  </span>
                </label>
              )}

              {replaceNotice && (
                <div
                  className={`p-3 rounded-lg border text-xs ${
                    replaceNotice.type === 'success'
                      ? 'bg-[#E8F3EE] border-[#BFE0D0] text-[#1E4D38]'
                      : 'bg-[#FDF2F2] border-[#F2C6C6] text-[#991B1B]'
                  }`}
                >
                  {replaceNotice.text}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!replaceFile || !replaceConfirmed || isReplacing}
                  className="px-4 py-2 rounded-lg bg-[#9A3B16] hover:bg-[#7B2D0F] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
                >
                  {isReplacing ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Replacing File...</span>
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Replace File at Same Path</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* TAB 3: RENAME / MOVE FILE */}
          {activeTab === 'move' && (
            <form onSubmit={handleConfirmMove} className="space-y-4">
              <div className="p-3.5 rounded-lg bg-[#FFFBEB] border border-[#F5D589] text-[#78350F] text-xs flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-semibold text-[#5C2808]">
                    Renaming or moving changes this file&apos;s URL
                  </div>
                  <p className="leading-relaxed">
                    Database tables are <strong>not</strong> modified automatically. Any published
                    articles, landing page banners, projects, portfolio items, or The Imaginers
                    member profiles referencing{' '}
                    <code className="font-mono bg-white/80 px-1 rounded">{entry.fullPath}</code>{' '}
                    will break until you update their URLs manually.
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#593E28] mb-1">
                    Current Path in {bucket.id}
                  </label>
                  <div className="font-mono text-xs bg-[#F3ECE0] text-[#593E28] px-3 py-2 rounded-lg border border-[#DFD2BD] break-all">
                    {entry.fullPath}
                  </div>
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <label
                      htmlFor="storage-move-target-input"
                      className="block text-xs font-semibold text-[#1F130A]"
                    >
                      New Destination Path in {bucket.id}
                    </label>
                    <div className="flex items-center gap-2 text-[11px]">
                      {parentDir && (
                        <button
                          type="button"
                          onClick={() => {
                            setTargetMovePath(entry.name);
                            setMoveConfirmed(false);
                          }}
                          className="text-[#9A3B16] hover:underline cursor-pointer"
                        >
                          Move to bucket root
                        </button>
                      )}
                      {targetMovePath !== entry.fullPath && (
                        <button
                          type="button"
                          onClick={() => {
                            setTargetMovePath(entry.fullPath);
                            setMoveConfirmed(false);
                          }}
                          className="text-[#7E6248] hover:underline cursor-pointer"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    id="storage-move-target-input"
                    type="text"
                    value={targetMovePath}
                    disabled={isMoving}
                    onChange={(e) => {
                      setTargetMovePath(e.target.value);
                      setMoveConfirmed(false);
                      setMoveError(null);
                    }}
                    placeholder={
                      parentDir ? joinStoragePath(parentDir, 'new-name.ext') : 'folder/new-name.ext'
                    }
                    className="w-full bg-white text-[#1F130A] font-mono text-xs sm:text-sm px-3 py-2 rounded-lg border border-[#D5C5AC] focus:outline-none focus:border-[#9A3B16]"
                  />
                  {!moveValidation.valid && (
                    <p className="text-xs text-[#991B1B] mt-1">{moveValidation.error}</p>
                  )}
                </div>
              </div>

              {moveValidation.valid && !isMoveUnchanged && (
                <label className="flex items-start gap-2.5 p-3 rounded-lg bg-white border border-[#DFD2BD] text-xs text-[#3B2818] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={moveConfirmed}
                    disabled={isMoving}
                    onChange={(e) => setMoveConfirmed(e.target.checked)}
                    className="mt-0.5 accent-[#9A3B16]"
                  />
                  <span>
                    I understand moving{' '}
                    <strong className="font-mono text-[#1F130A]">{entry.fullPath}</strong> to{' '}
                    <strong className="font-mono text-[#1F130A]">
                      {moveValidation.normalized}
                    </strong>{' '}
                    changes its URL and may break existing content references.
                  </span>
                </label>
              )}

              {moveError && (
                <div className="p-3 rounded-lg bg-[#FDF2F2] border border-[#F2C6C6] text-[#991B1B] text-xs">
                  {moveError}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!moveValidation.valid || isMoveUnchanged || !moveConfirmed || isMoving}
                  className="px-4 py-2 rounded-lg bg-[#1F130A] hover:bg-[#352112] disabled:opacity-50 text-[#FCF9F3] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
                >
                  {isMoving ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Moving File...</span>
                    </>
                  ) : (
                    <>
                      <ArrowRightLeft className="w-3.5 h-3.5" />
                      <span>Confirm Rename / Move</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-[#FAF6EE] border-t border-[#DFD2BD] flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onRequestDelete(entry)}
            className="px-3.5 py-2 rounded-lg bg-[#FDF2F2] hover:bg-[#FCE4E4] disabled:opacity-50 border border-[#F2C6C6] text-[#991B1B] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete File...</span>
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[#F3ECE0] hover:bg-[#E7DDD0] disabled:opacity-50 border border-[#D5C5AC] text-[#1F130A] text-xs font-semibold cursor-pointer transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
