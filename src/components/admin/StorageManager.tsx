/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Folder,
  FileText,
  Film,
  Music,
  FileArchive,
  FileCode,
  File as FileIcon,
  Image as ImageIcon,
  Upload,
  RefreshCw,
  Search,
  LayoutGrid,
  List as ListIcon,
  Copy,
  ExternalLink,
  Trash2,
  SlidersHorizontal,
  ChevronRight,
  CornerLeftUp,
  AlertTriangle,
  Check,
  Loader2,
  Info,
  HardDrive,
  Plus,
  X,
} from 'lucide-react';
import {
  StorageBucketInfo,
  StorageEntry,
  storageService,
  formatBytes,
  getFileExtension,
} from '../../services/storageService';
import {
  StorageUploadModal,
  StorageFileDetailsModal,
  StorageDeleteConfirmModal,
} from './StorageModals';

type ViewMode = 'grid' | 'list';
type EntryTypeFilter = 'all' | 'images' | 'documents' | 'folders';
type SortPreset = 'name_asc' | 'name_desc' | 'updated_desc';

const PAGE_SIZE = 48;

function formatShortDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function getNonImageIcon(name: string, mimeType?: string | null): React.ElementType {
  const mime = (mimeType || '').toLowerCase();
  const ext = getFileExtension(name);

  if (mime.startsWith('video/') || ['mp4', 'webm', 'mov', 'avi'].includes(ext)) return Film;
  if (mime.startsWith('audio/') || ['mp3', 'wav', 'ogg', 'm4a'].includes(ext)) return Music;
  if (
    mime.includes('zip') ||
    mime.includes('tar') ||
    mime.includes('compressed') ||
    ['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)
  ) {
    return FileArchive;
  }
  if (
    mime.includes('json') ||
    mime.includes('javascript') ||
    mime.includes('xml') ||
    ['json', 'md', 'csv', 'xml', 'yml', 'yaml'].includes(ext)
  ) {
    return FileCode;
  }
  if (mime.includes('pdf') || mime.startsWith('text/') || ['pdf', 'doc', 'docx', 'txt'].includes(ext)) {
    return FileText;
  }
  return FileIcon;
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.className = 'fixed opacity-0 pointer-events-none';
    document.body.appendChild(el);
    el.focus();
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export const StorageManager: React.FC = () => {
  // Bucket state
  const [buckets, setBuckets] = useState<StorageBucketInfo[]>([]);
  const [selectedBucketId, setSelectedBucketId] = useState<string>('');
  const [bucketsLoading, setBucketsLoading] = useState<boolean>(true);
  const [bucketError, setBucketError] = useState<string | null>(null);
  const [enumerationNotice, setEnumerationNotice] = useState<string | null>(null);
  const [showRlsDetails, setShowRlsDetails] = useState<boolean>(false);

  // Connect existing bucket manually when storage.buckets SELECT is restricted
  const [showConnectBucketInput, setShowConnectBucketInput] = useState<boolean>(false);
  const [customBucketIdInput, setCustomBucketIdInput] = useState<string>('');
  const [connectingBucket, setConnectingBucket] = useState<boolean>(false);

  // Folder & listing state
  const [currentFolder, setCurrentFolder] = useState<string>('');
  const [entries, setEntries] = useState<StorageEntry[]>([]);
  const [entriesLoading, setEntriesLoading] = useState<boolean>(false);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [entriesError, setEntriesError] = useState<string | null>(null);
  const [page, setPage] = useState<number>(0);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [refreshTick, setRefreshTick] = useState<number>(0);
  const [brokenPreviewPaths, setBrokenPreviewPaths] = useState<Set<string>>(new Set());

  // Search, Filter, Sort & View state
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<EntryTypeFilter>('all');
  const [sortPreset, setSortPreset] = useState<SortPreset>('name_asc');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  // Active modals & quick action states
  const [uploadModalOpen, setUploadModalOpen] = useState<boolean>(false);
  const [activeDetailsEntry, setActiveDetailsEntry] = useState<StorageEntry | null>(null);
  const [entryPendingDelete, setEntryPendingDelete] = useState<StorageEntry | null>(null);
  const [copyingPath, setCopyingPath] = useState<string | null>(null);
  const [bannerToast, setBannerToast] = useState<{ ok: boolean; text: string } | null>(null);

  const showToast = useCallback((text: string, ok: boolean = true) => {
    setBannerToast({ ok, text });
    setTimeout(() => {
      setBannerToast((prev) => (prev?.text === text ? null : prev));
    }, 3600);
  }, []);

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 260);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Load accessible buckets
  const loadBuckets = useCallback(async () => {
    setBucketsLoading(true);
    setBucketError(null);

    const res = await storageService.discoverBuckets();
    setBuckets(res.buckets);
    setEnumerationNotice(res.enumerationNotice);
    setBucketError(res.error);

    if (res.buckets.length > 0) {
      setSelectedBucketId((prev) =>
        prev && res.buckets.some((b) => b.id === prev) ? prev : res.buckets[0].id
      );
    } else {
      setSelectedBucketId('');
    }

    setBucketsLoading(false);
  }, []);

  useEffect(() => {
    loadBuckets();
  }, [loadBuckets]);

  const selectedBucket = useMemo(
    () => buckets.find((b) => b.id === selectedBucketId) || null,
    [buckets, selectedBucketId]
  );

  const sortConfig = useMemo((): { column: 'name' | 'updated_at'; order: 'asc' | 'desc' } => {
    if (sortPreset === 'name_desc') return { column: 'name', order: 'desc' };
    if (sortPreset === 'updated_desc') return { column: 'updated_at', order: 'desc' };
    return { column: 'name', order: 'asc' };
  }, [sortPreset]);

  // Load first page of entries whenever bucket, folder, search, sort, or refreshTick changes
  useEffect(() => {
    if (!selectedBucket) {
      setEntries([]);
      setHasMore(false);
      return;
    }

    let cancelled = false;

    (async () => {
      setEntriesLoading(true);
      setEntriesError(null);
      setPage(0);

      const res = await storageService.listEntries({
        bucket: selectedBucket,
        folderPath: currentFolder,
        page: 0,
        pageSize: PAGE_SIZE,
        search: debouncedSearch,
        sortByColumn: sortConfig.column,
        sortOrder: sortConfig.order,
      });

      if (cancelled) return;

      setEntries(res.entries);
      setHasMore(res.hasMore);
      setEntriesError(res.error);
      setBrokenPreviewPaths(new Set());
      setEntriesLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedBucket, currentFolder, debouncedSearch, sortConfig, refreshTick]);

  const handleLoadMore = async () => {
    if (!selectedBucket || loadingMore || !hasMore) return;
    const nextPage = page + 1;
    setLoadingMore(true);

    const res = await storageService.listEntries({
      bucket: selectedBucket,
      folderPath: currentFolder,
      page: nextPage,
      pageSize: PAGE_SIZE,
      search: debouncedSearch,
      sortByColumn: sortConfig.column,
      sortOrder: sortConfig.order,
    });

    setLoadingMore(false);

    if (res.error) {
      showToast(`Could not load additional items: ${res.error}`, false);
      return;
    }

    setPage(nextPage);
    setHasMore(res.hasMore);
    setEntries((prev) => {
      const seen = new Set(prev.map((e) => `${e.kind}:${e.fullPath}`));
      const appended = res.entries.filter((e) => !seen.has(`${e.kind}:${e.fullPath}`));
      return [...prev, ...appended];
    });
  };

  const handleSelectBucket = (nextBucketId: string) => {
    setSelectedBucketId(nextBucketId);
    setCurrentFolder('');
    setSearchInput('');
    setDebouncedSearch('');
  };

  const handleConnectExistingBucket = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customBucketIdInput.trim();
    if (!trimmed || connectingBucket) return;

    if (buckets.some((b) => b.id === trimmed)) {
      handleSelectBucket(trimmed);
      setCustomBucketIdInput('');
      setShowConnectBucketInput(false);
      return;
    }

    setConnectingBucket(true);
    const res = await storageService.connectExistingBucketById(trimmed);
    setConnectingBucket(false);

    if (res.error || !res.bucket) {
      showToast(res.error || `Could not access bucket "${trimmed}".`, false);
      return;
    }

    setBuckets((prev) => [...prev, res.bucket!]);
    setSelectedBucketId(res.bucket.id);
    setCurrentFolder('');
    setCustomBucketIdInput('');
    setShowConnectBucketInput(false);
    showToast(`Connected to existing bucket "${res.bucket.name}".`, true);
  };

  const handleNavigateFolder = (folderFullPath: string) => {
    setCurrentFolder(folderFullPath);
    setSearchInput('');
    setDebouncedSearch('');
  };

  const handleNavigateUp = () => {
    if (!currentFolder) return;
    const segments = currentFolder.split('/');
    segments.pop();
    handleNavigateFolder(segments.join('/'));
  };

  const breadcrumbSegments = useMemo(() => {
    if (!currentFolder) return [];
    const parts = currentFolder.split('/').filter(Boolean);
    return parts.map((segment, index) => ({
      label: segment,
      fullPath: parts.slice(0, index + 1).join('/'),
    }));
  }, [currentFolder]);

  const filteredEntries = useMemo(() => {
    return entries.filter((entry) => {
      if (typeFilter === 'folders') return entry.kind === 'folder';
      if (typeFilter === 'images') return entry.kind === 'file' && entry.isImage;
      if (typeFilter === 'documents') return entry.kind === 'file' && !entry.isImage;
      return true;
    });
  }, [entries, typeFilter]);

  const existingFileNamesInFolder = useMemo(() => {
    const names = new Set<string>();
    entries.forEach((e) => {
      if (e.kind === 'file') names.add(e.name);
    });
    return names;
  }, [entries]);

  const handleQuickCopyUrl = async (entry: StorageEntry, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!selectedBucket || entry.kind !== 'file' || copyingPath) return;

    if (selectedBucket.accessState === 'public') {
      const pubUrl = storageService.getPublicUrl(selectedBucket.id, entry.fullPath);
      if (!pubUrl) {
        showToast('Could not build public URL.', false);
        return;
      }
      const ok = await copyToClipboard(pubUrl);
      showToast(
        ok
          ? `Copied public URL for "${entry.name}".`
          : 'Clipboard blocked by browser. Open file details to copy manually.',
        ok
      );
      return;
    }

    // Private or unverified bucket -> generate a finite 1-hour signed URL cleanly
    setCopyingPath(entry.fullPath);
    const res = await storageService.createSignedUrl(selectedBucket.id, entry.fullPath, 3600);
    setCopyingPath(null);

    if (res.error || !res.signedUrl) {
      showToast(res.error || 'Failed to generate signed URL.', false);
      return;
    }

    const ok = await copyToClipboard(res.signedUrl);
    showToast(
      ok
        ? `Copied temporary signed URL (expires in 1 hour) for "${entry.name}".`
        : 'Signed URL generated, but clipboard access was blocked. Open file details to copy.',
      ok
    );
  };

  const refreshCurrentFolder = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  const folderCount = filteredEntries.filter((e) => e.kind === 'folder').length;
  const fileCount = filteredEntries.filter((e) => e.kind === 'file').length;

  return (
    <div className="space-y-4 my-2 sm:my-4 min-w-0">
      {/* Status Toast */}
      {bannerToast && (
        <div
          role="status"
          className={`p-3 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-between gap-3 ${
            bannerToast.ok
              ? 'bg-[#EDF9F0] border-[#86D29B] text-[#17562A]'
              : 'bg-red-50 border-red-300 text-red-800'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {bannerToast.ok ? (
              <Check className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span className="break-words">{bannerToast.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBannerToast(null)}
            aria-label="Dismiss notification"
            className="p-1 opacity-75 hover:opacity-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top Toolbar: Bucket Selector + Refresh + Upload */}
      <div className="p-4 rounded-2xl bg-[#FFFDF7] border-2 border-[#D6BC90] shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Left: Bucket Selector & Access Mode */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <HardDrive className="w-5 h-5 text-[#8B5226] shrink-0" />
              <label htmlFor="storage-bucket-selector" className="text-xs font-bold text-[#5C3210] shrink-0">
                Bucket:
              </label>
              <select
                id="storage-bucket-selector"
                value={selectedBucketId}
                onChange={(e) => handleSelectBucket(e.target.value)}
                disabled={bucketsLoading || buckets.length === 0}
                className="bg-[#FAF5E8] text-[#381E0A] font-bold text-sm px-3 py-2 rounded-xl border border-[#CBB38B] focus:outline-none focus:border-[#2F8FE0] min-h-[40px] max-w-full sm:min-w-[210px]"
              >
                {buckets.length === 0 ? (
                  <option value="">
                    {bucketsLoading ? 'Loading buckets…' : 'No accessible buckets'}
                  </option>
                ) : (
                  buckets.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} (
                      {b.accessState === 'public'
                        ? 'Public'
                        : b.accessState === 'private'
                          ? 'Private'
                          : 'Access Unverified'}
                      )
                    </option>
                  ))
                )}
              </select>
            </div>

            {selectedBucket && (
              <div className="text-xs text-[#6B492B] font-semibold flex flex-wrap items-center gap-x-2 gap-y-0.5 pl-7 sm:pl-1">
                <span>
                  {selectedBucket.accessState === 'public'
                    ? 'Public URLs enabled'
                    : selectedBucket.accessState === 'private'
                      ? 'Private · Expiring signed URLs'
                      : 'Object access active'}
                </span>
                {selectedBucket.fileSizeLimit && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Limit {formatBytes(selectedBucket.fileSizeLimit)}</span>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Right: Toolbar Actions */}
          <div className="flex flex-wrap items-center gap-2">
            {enumerationNotice && (
              <button
                type="button"
                onClick={() => setShowConnectBucketInput((v) => !v)}
                className="px-3 py-2 min-h-[40px] rounded-xl text-xs font-bold bg-[#FAF0D4] hover:bg-[#EFE0B9] text-[#4A2408] border border-[#CBB38B] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Open Bucket by ID</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                loadBuckets();
                refreshCurrentFolder();
              }}
              disabled={bucketsLoading || entriesLoading}
              className="px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-bold bg-[#FAF0D4] hover:bg-[#EFE0B9] text-[#4A2408] border border-[#CBB38B] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${bucketsLoading || entriesLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => setUploadModalOpen(true)}
              disabled={!selectedBucket}
              className="game-btn-blue text-xs sm:text-sm !min-h-[40px] !py-2 !px-4 inline-flex items-center gap-2 disabled:opacity-50"
            >
              <Upload className="w-4 h-4" />
              <span>Upload Files</span>
            </button>
          </div>
        </div>

        {/* Optional Connect Existing Bucket Form (when storage.buckets SELECT is restricted) */}
        {showConnectBucketInput && (
          <form
            onSubmit={handleConnectExistingBucket}
            className="pt-3 border-t border-[#E6D5B8] flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
          >
            <input
              type="text"
              value={customBucketIdInput}
              onChange={(e) => setCustomBucketIdInput(e.target.value)}
              placeholder="Enter existing Supabase bucket ID (does not create new buckets)"
              className="flex-1 bg-white text-[#381E0A] placeholder-[#9C7955] text-xs sm:text-sm font-semibold px-3 py-2 rounded-xl border border-[#CBB38B] focus:outline-none focus:border-[#2F8FE0]"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={!customBucketIdInput.trim() || connectingBucket}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#146FBF] hover:bg-[#0D4F8B] text-white cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                {connectingBucket && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Connect</span>
              </button>
              <button
                type="button"
                onClick={() => setShowConnectBucketInput(false)}
                className="px-3 py-2 rounded-xl text-xs font-bold text-[#6B492B] hover:text-[#381E0A] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* Bucket Enumeration / RLS Advisory */}
        {enumerationNotice && (
          <div className="pt-2.5 border-t border-[#E6D5B8] text-xs text-[#6B492B]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-start gap-2 min-w-0 flex-1">
                <Info className="w-4 h-4 text-[#9E5F2A] shrink-0 mt-0.5" />
                <span className="leading-relaxed">{enumerationNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setShowRlsDetails((v) => !v)}
                className="text-[#146FBF] hover:underline font-bold shrink-0 cursor-pointer"
              >
                {showRlsDetails ? 'Hide SQL permissions info' : 'Required permissions'}
              </button>
            </div>

            {showRlsDetails && (
              <div className="mt-2 p-3 rounded-xl bg-[#FAF5E8] border border-[#D6BC90] text-[11px] text-[#381E0A] space-y-1 leading-relaxed">
                <div className="font-bold">Minimum Safe Supabase Storage RLS Permissions:</div>
                <div>
                  1. <code className="font-mono">SELECT</code> on <code className="font-mono">storage.buckets</code> for authorized admins (enables <code className="font-mono">listBuckets()</code> and public/private metadata inspection).
                </div>
                <div>
                  2. <code className="font-mono">SELECT</code>, <code className="font-mono">INSERT</code>, <code className="font-mono">UPDATE</code>, and <code className="font-mono">DELETE</code> on <code className="font-mono">storage.objects</code> restricted to authorized admins (see <code className="font-mono">supabase/migrations/20261103_storage_admin_policies.sql</code>).
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Fatal Bucket Access Error State */}
      {bucketError && buckets.length === 0 && !bucketsLoading && (
        <div
          role="alert"
          className="p-6 rounded-2xl bg-[#FFFDF7] border-2 border-[#D6BC90] space-y-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1.5 min-w-0">
              <h3 className="font-display text-lg text-[#381E0A]">
                Storage Bucket Listing Unavailable
              </h3>
              <p className="text-xs sm:text-sm text-[#5C3210] font-semibold leading-relaxed">
                {bucketError}
              </p>
              <p className="text-xs text-[#6B492B] leading-relaxed">
                Review and apply <code className="font-mono font-bold">supabase/migrations/20261103_storage_admin_policies.sql</code> in the Supabase SQL Editor to grant authorized administrators <code className="font-mono">SELECT</code> on <code className="font-mono">storage.buckets</code> and <code className="font-mono">SELECT/INSERT/UPDATE/DELETE</code> on <code className="font-mono">storage.objects</code> without exposing anonymous write access.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 pl-9">
            <button
              type="button"
              onClick={loadBuckets}
              className="game-btn-wood text-xs !min-h-[38px] !py-2 !px-4 inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
            <button
              type="button"
              onClick={() => setShowConnectBucketInput(true)}
              className="px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-bold bg-[#FAF0D4] hover:bg-[#EFE0B9] text-[#4A2408] border border-[#CBB38B] cursor-pointer"
            >
              Connect Bucket by ID
            </button>
          </div>
        </div>
      )}

      {/* Main Browser Workspace */}
      {selectedBucket && (
        <div className="rounded-2xl bg-[#FFFDF7] border-2 border-[#D6BC90] shadow-xs overflow-hidden">
          {/* Breadcrumbs + Search + Filter + View Controls */}
          <div className="p-3.5 sm:p-4 bg-[#FAF5E8] border-b border-[#D6BC90] space-y-3">
            {/* Breadcrumb Path Bar */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <nav
                aria-label="Storage folder breadcrumbs"
                className="flex items-center gap-1 text-xs sm:text-sm font-bold text-[#381E0A] flex-wrap min-w-0"
              >
                <button
                  type="button"
                  onClick={() => handleNavigateFolder('')}
                  className={`px-2 py-1 rounded-lg transition-colors cursor-pointer ${
                    !currentFolder
                      ? 'bg-[#FFFDF7] text-[#381E0A] border border-[#CBB38B]'
                      : 'text-[#146FBF] hover:bg-[#EFE2C6]'
                  }`}
                >
                  {selectedBucket.name}
                </button>

                {breadcrumbSegments.map((seg, idx) => {
                  const isLast = idx === breadcrumbSegments.length - 1;
                  return (
                    <React.Fragment key={seg.fullPath}>
                      <ChevronRight className="w-3.5 h-3.5 text-[#9C7955] shrink-0" />
                      <button
                        type="button"
                        onClick={() => handleNavigateFolder(seg.fullPath)}
                        className={`px-2 py-1 rounded-lg transition-colors cursor-pointer max-w-[200px] truncate ${
                          isLast
                            ? 'bg-[#FFFDF7] text-[#381E0A] border border-[#CBB38B]'
                            : 'text-[#146FBF] hover:bg-[#EFE2C6]'
                        }`}
                      >
                        {seg.label}
                      </button>
                    </React.Fragment>
                  );
                })}
              </nav>

              {currentFolder && (
                <button
                  type="button"
                  onClick={handleNavigateUp}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-[#4A2408] bg-[#FAF0D4] hover:bg-[#EFE0B9] border border-[#CBB38B] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <CornerLeftUp className="w-3.5 h-3.5" />
                  <span>Up one level</span>
                </button>
              )}
            </div>

            {/* Search, Filter Tabs, Sort & Grid/List Switcher */}
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
              {/* Search Input */}
              <div className="relative w-full xl:max-w-xs">
                <Search className="w-4 h-4 text-[#8C6B4E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search file or folder name…"
                  aria-label="Search files in current folder"
                  className="w-full bg-white text-[#381E0A] placeholder-[#9C7955] text-xs sm:text-sm font-semibold pl-9 pr-8 py-2 rounded-xl border border-[#CBB38B] focus:outline-none focus:border-[#2F8FE0] min-h-[38px]"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => setSearchInput('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8C6B4E] hover:text-[#381E0A] p-0.5 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Filter + Sort + View Mode */}
              <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
                {/* Interactive Type Filter Buttons */}
                <div className="flex items-center gap-0.5 p-1 rounded-xl bg-[#EFE2C6] border border-[#D6BC90]">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'images', label: 'Images' },
                      { id: 'documents', label: 'Other' },
                      { id: 'folders', label: 'Folders' },
                    ] as { id: EntryTypeFilter; label: string }[]
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setTypeFilter(f.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        typeFilter === f.id
                          ? 'bg-[#FFFDF7] text-[#381E0A] shadow-2xs'
                          : 'text-[#6B492B] hover:text-[#381E0A]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {/* Sort Selector */}
                <label className="sr-only" htmlFor="storage-sort-select">
                  Sort items
                </label>
                <select
                  id="storage-sort-select"
                  value={sortPreset}
                  onChange={(e) => setSortPreset(e.target.value as SortPreset)}
                  className="bg-white text-[#381E0A] text-xs font-bold px-2.5 py-2 rounded-xl border border-[#CBB38B] min-h-[36px]"
                >
                  <option value="name_asc">Name (A–Z)</option>
                  <option value="name_desc">Name (Z–A)</option>
                  <option value="updated_desc">Recently Updated</option>
                </select>

                {/* View Mode Toggle */}
                <div className="flex items-center gap-0.5 p-1 rounded-xl bg-[#EFE2C6] border border-[#D6BC90]">
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    aria-label="Grid view"
                    title="Grid view"
                    className={`p-1.5 rounded-lg cursor-pointer ${
                      viewMode === 'grid'
                        ? 'bg-[#FFFDF7] text-[#381E0A] shadow-2xs'
                        : 'text-[#6B492B] hover:text-[#381E0A]'
                    }`}
                  >
                    <LayoutGrid className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    aria-label="List view"
                    title="List view"
                    className={`p-1.5 rounded-lg cursor-pointer ${
                      viewMode === 'list'
                        ? 'bg-[#FFFDF7] text-[#381E0A] shadow-2xs'
                        : 'text-[#6B492B] hover:text-[#381E0A]'
                    }`}
                  >
                    <ListIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Summary Count Strip */}
          {!entriesLoading && !entriesError && (
            <div className="px-4 py-2 bg-[#FFFDF7] border-b border-[#EFE2C6] text-xs text-[#6B492B] font-semibold flex items-center justify-between gap-2">
              <span>
                {folderCount} {folderCount === 1 ? 'folder' : 'folders'} · {fileCount}{' '}
                {fileCount === 1 ? 'file' : 'files'} shown
                {hasMore ? ' (more available)' : ''}
              </span>
              {debouncedSearch && <span>Filtered by &ldquo;{debouncedSearch}&rdquo;</span>}
            </div>
          )}

          {/* Browser Body */}
          <div className="p-4">
            {entriesLoading ? (
              <div
                role="status"
                aria-label="Loading files"
                className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5 animate-pulse"
              >
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-[#E6D5B8] bg-[#FAF5E8] overflow-hidden"
                  >
                    <div className="h-36 bg-[#EAD8B6]" />
                    <div className="p-3 space-y-2">
                      <div className="h-3.5 w-3/4 rounded bg-[#DEC59A]" />
                      <div className="h-3 w-1/2 rounded bg-[#E8D5B4]" />
                    </div>
                  </div>
                ))}
              </div>
            ) : entriesError ? (
              <div role="alert" className="py-10 px-4 text-center max-w-lg mx-auto space-y-3">
                <AlertTriangle className="w-9 h-9 text-amber-700 mx-auto" />
                <h3 className="font-display text-lg text-[#381E0A]">
                  Could Not List Objects in &ldquo;{selectedBucket.name}&rdquo;
                </h3>
                <p className="text-xs sm:text-sm text-[#5C3210] font-semibold leading-relaxed">
                  {entriesError}
                </p>
                <p className="text-xs text-[#6B492B] leading-relaxed">
                  Listing objects requires an active <code className="font-mono">SELECT</code> RLS policy on <code className="font-mono">storage.objects</code> for your administrator account.
                </p>
                <button
                  type="button"
                  onClick={refreshCurrentFolder}
                  className="game-btn-wood text-xs !min-h-[38px] !py-2 !px-4 inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry</span>
                </button>
              </div>
            ) : filteredEntries.length === 0 ? (
              <div className="py-12 px-4 text-center space-y-3">
                <Folder className="w-10 h-10 text-[#B89364] mx-auto" />
                <div className="font-display text-lg text-[#381E0A]">
                  {debouncedSearch || typeFilter !== 'all'
                    ? 'No Matching Items'
                    : currentFolder
                      ? 'This Folder Is Empty'
                      : 'This Bucket Is Empty'}
                </div>
                <p className="text-xs sm:text-sm text-[#6B492B] font-semibold max-w-md mx-auto">
                  {debouncedSearch || typeFilter !== 'all'
                    ? 'Try clearing the search query or switching the file type filter.'
                    : `Upload images or assets directly into /${currentFolder || selectedBucket.name}.`}
                </p>
                {!(debouncedSearch || typeFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => setUploadModalOpen(true)}
                    className="game-btn-blue text-xs !min-h-[38px] !py-2 !px-4 inline-flex items-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Files</span>
                  </button>
                )}
              </div>
            ) : viewMode === 'grid' ? (
              /* GRID VIEW */
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5">
                {filteredEntries.map((entry) => {
                  if (entry.kind === 'folder') {
                    return (
                      <button
                        key={`folder:${entry.fullPath}`}
                        type="button"
                        onClick={() => handleNavigateFolder(entry.fullPath)}
                        className="group rounded-xl border border-[#D6BC90] hover:border-[#8B5226] bg-[#FAF5E8] hover:bg-[#F4E7CC] p-3.5 flex items-center gap-3 text-left transition-colors cursor-pointer min-w-0"
                      >
                        <div className="w-10 h-10 rounded-xl bg-[#FFFDF7] border border-[#D6BC90] flex items-center justify-center shrink-0">
                          <Folder className="w-5 h-5 text-[#C57B27]" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-bold text-[#381E0A] group-hover:text-[#146FBF] truncate">
                            {entry.name}
                          </div>
                          <div className="text-[11px] text-[#7C471E] font-semibold">Folder</div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#9C7955] shrink-0" />
                      </button>
                    );
                  }

                  const NonImageIcon = getNonImageIcon(entry.name, entry.mimeType);
                  const extLabel =
                    getFileExtension(entry.name).toUpperCase() ||
                    entry.mimeType?.split('/')[1]?.toUpperCase() ||
                    'FILE';
                  const openHref =
                    selectedBucket.accessState === 'public'
                      ? storageService.getPublicUrl(selectedBucket.id, entry.fullPath)
                      : entry.previewUrl;

                  return (
                    <div
                      key={`file:${entry.fullPath}`}
                      onClick={() => setActiveDetailsEntry(entry)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setActiveDetailsEntry(entry);
                        }
                      }}
                      className="group rounded-xl border border-[#D6BC90] hover:border-[#8B5226] bg-white hover:bg-[#FFFDF9] overflow-hidden flex flex-col justify-between transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F8FE0] min-w-0"
                    >
                      {/* Thumbnail / File Type Surface */}
                      <div>
                        <div className="h-40 w-full bg-[#F4E9D4] border-b border-[#EFE2C6] flex items-center justify-center p-2 overflow-hidden relative">
                          {entry.isImage &&
                          entry.previewUrl &&
                          !brokenPreviewPaths.has(entry.fullPath) ? (
                            <img
                              src={entry.previewUrl}
                              alt={entry.name}
                              loading="lazy"
                              onError={() =>
                                setBrokenPreviewPaths((prev) => new Set(prev).add(entry.fullPath))
                              }
                              className="max-h-full max-w-full w-auto h-auto object-contain rounded"
                            />
                          ) : (
                            <div className="flex flex-col items-center justify-center text-[#7C471E]">
                              {entry.isImage ? (
                                <ImageIcon className="w-9 h-9 mb-1 opacity-75" />
                              ) : (
                                <NonImageIcon className="w-9 h-9 mb-1 opacity-75" />
                              )}
                              <span className="text-[11px] font-mono font-bold">{extLabel}</span>
                            </div>
                          )}
                        </div>

                        {/* File Name & Unboxed Metadata */}
                        <div className="p-3 space-y-1">
                          <div
                            className="text-xs sm:text-sm font-bold text-[#381E0A] group-hover:text-[#146FBF] truncate"
                            title={entry.name}
                          >
                            {entry.name}
                          </div>
                          <div className="text-[11px] text-[#7C471E] font-semibold flex items-center gap-1.5 truncate">
                            <span>{extLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatBytes(entry.sizeBytes)}</span>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{formatShortDate(entry.updatedAt)}</span>
                          </div>
                        </div>
                      </div>

                      {/* Quick Contextual Actions */}
                      <div
                        className="px-3 py-2 bg-[#FAF5E8] border-t border-[#EFE2C6] flex items-center justify-between gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={(e) => handleQuickCopyUrl(entry, e)}
                          disabled={copyingPath === entry.fullPath}
                          title={
                            selectedBucket.accessState === 'public'
                              ? 'Copy public URL'
                              : 'Generate & copy 1-hour signed URL'
                          }
                          className="px-2 py-1 rounded-lg text-[11px] font-bold text-[#146FBF] hover:bg-[#E7F2FD] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          {copyingPath === entry.fullPath ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {selectedBucket.accessState === 'public' ? 'Copy URL' : 'Copy Signed'}
                          </span>
                        </button>

                        <div className="flex items-center gap-1">
                          {openHref && (
                            <a
                              href={openHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Open in new tab"
                              aria-label={`Open ${entry.name} in new tab`}
                              className="p-1.5 rounded-lg text-[#5C3210] hover:bg-[#EFE0B9]"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => setActiveDetailsEntry(entry)}
                            title="Details, replace, or rename"
                            aria-label={`Manage ${entry.name}`}
                            className="p-1.5 rounded-lg text-[#5C3210] hover:bg-[#EFE0B9] cursor-pointer"
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEntryPendingDelete(entry)}
                            title="Delete file"
                            aria-label={`Delete ${entry.name}`}
                            className="p-1.5 rounded-lg text-red-700 hover:bg-red-100 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* COMPACT LIST VIEW */
              <div className="divide-y divide-[#EFE2C6] border border-[#D6BC90] rounded-xl bg-white overflow-hidden">
                {filteredEntries.map((entry) => {
                  if (entry.kind === 'folder') {
                    return (
                      <button
                        key={`folder:${entry.fullPath}`}
                        type="button"
                        onClick={() => handleNavigateFolder(entry.fullPath)}
                        className="w-full px-3.5 py-2.5 hover:bg-[#FAF5E8] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer min-w-0"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Folder className="w-5 h-5 text-[#C57B27] shrink-0" />
                          <span className="text-xs sm:text-sm font-bold text-[#381E0A] truncate">
                            {entry.name}
                          </span>
                        </div>
                        <span className="text-xs text-[#7C471E] font-semibold shrink-0 inline-flex items-center gap-1">
                          <span>Open folder</span>
                          <ChevronRight className="w-4 h-4" />
                        </span>
                      </button>
                    );
                  }

                  const NonImageIcon = getNonImageIcon(entry.name, entry.mimeType);
                  const openHref =
                    selectedBucket.accessState === 'public'
                      ? storageService.getPublicUrl(selectedBucket.id, entry.fullPath)
                      : entry.previewUrl;

                  return (
                    <div
                      key={`file:${entry.fullPath}`}
                      onClick={() => setActiveDetailsEntry(entry)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setActiveDetailsEntry(entry);
                        }
                      }}
                      className="px-3.5 py-2.5 hover:bg-[#FAF5E8] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 cursor-pointer min-w-0"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="w-10 h-10 rounded-lg bg-[#F4E9D4] border border-[#E6D5B8] flex items-center justify-center overflow-hidden shrink-0">
                          {entry.isImage &&
                          entry.previewUrl &&
                          !brokenPreviewPaths.has(entry.fullPath) ? (
                            <img
                              src={entry.previewUrl}
                              alt={entry.name}
                              loading="lazy"
                              onError={() =>
                                setBrokenPreviewPaths((prev) => new Set(prev).add(entry.fullPath))
                              }
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <NonImageIcon className="w-5 h-5 text-[#7C471E]" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="text-xs sm:text-sm font-bold text-[#381E0A] truncate">
                            {entry.name}
                          </div>
                          <div className="text-[11px] text-[#7C471E] font-semibold flex flex-wrap items-center gap-x-1.5">
                            <span>{entry.mimeType || getFileExtension(entry.name).toUpperCase() || 'File'}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatBytes(entry.sizeBytes)}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatShortDate(entry.updatedAt)}</span>
                          </div>
                        </div>
                      </div>

                      <div
                        className="flex items-center justify-end gap-1.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={(e) => handleQuickCopyUrl(entry, e)}
                          disabled={copyingPath === entry.fullPath}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-[#146FBF] bg-[#EEF6FE] hover:bg-[#DCEBFC] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          {copyingPath === entry.fullPath ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {selectedBucket.accessState === 'public' ? 'Copy URL' : 'Copy Signed'}
                          </span>
                        </button>

                        {openHref && (
                          <a
                            href={openHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open ${entry.name}`}
                            className="p-1.5 rounded-lg text-[#5C3210] hover:bg-[#EFE0B9]"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        )}

                        <button
                          type="button"
                          onClick={() => setActiveDetailsEntry(entry)}
                          aria-label={`Manage ${entry.name}`}
                          className="p-1.5 rounded-lg text-[#5C3210] hover:bg-[#EFE0B9] cursor-pointer"
                        >
                          <SlidersHorizontal className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setEntryPendingDelete(entry)}
                          aria-label={`Delete ${entry.name}`}
                          className="p-1.5 rounded-lg text-red-700 hover:bg-red-100 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Incremental Pagination */}
            {hasMore && !entriesLoading && !entriesError && (
              <div className="pt-5 flex justify-center">
                <button
                  type="button"
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                  className="game-btn-wood text-xs !min-h-[40px] !py-2 !px-6 inline-flex items-center gap-2 disabled:opacity-50"
                >
                  {loadingMore ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Loading more…</span>
                    </>
                  ) : (
                    <span>Load More Files</span>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Upload Dialog */}
      {selectedBucket && (
        <StorageUploadModal
          isOpen={uploadModalOpen}
          bucket={selectedBucket}
          currentFolder={currentFolder}
          existingFileNames={existingFileNamesInFolder}
          onClose={() => setUploadModalOpen(false)}
          onUploaded={refreshCurrentFolder}
        />
      )}

      {/* File Details / Replace / Rename & Move Dialog */}
      {selectedBucket && (
        <StorageFileDetailsModal
          entry={activeDetailsEntry}
          bucket={selectedBucket}
          onClose={() => setActiveDetailsEntry(null)}
          onMutated={() => {
            refreshCurrentFolder();
          }}
          onRequestDelete={(entry) => setEntryPendingDelete(entry)}
        />
      )}

      {/* Delete Confirmation Dialog */}
      {selectedBucket && (
        <StorageDeleteConfirmModal
          entry={entryPendingDelete}
          bucket={selectedBucket}
          onClose={() => setEntryPendingDelete(null)}
          onDeleted={(deletedPath) => {
            showToast(`Deleted "${deletedPath}" from "${selectedBucket.name}".`, true);
            refreshCurrentFolder();
          }}
        />
      )}
    </div>
  );
};
