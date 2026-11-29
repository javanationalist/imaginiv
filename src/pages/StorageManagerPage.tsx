/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUp,
  Check,
  ChevronRight,
  Copy,
  Database,
  ExternalLink,
  FileArchive,
  FileAudio,
  FileCode,
  FileText,
  FileVideo,
  Folder,
  FolderOpen,
  Globe,
  HardDrive,
  Image as ImageIcon,
  Info,
  LayoutGrid,
  List,
  Loader2,
  Lock,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Shield,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { authService } from '../services/authService';
import { isSupabaseConfigured } from '../services/supabase';
import {
  formatStorageBytes,
  getParentFolderPath,
  splitPathSegments,
  STORAGE_PAGE_SIZE,
  storageManagerService,
} from '../services/storageManagerService';
import {
  StorageBucketSummary,
  StorageFileCategoryFilter,
  StorageObjectEntry,
  StorageSortField,
  StorageSortOrder,
} from '../types';
import { StorageUploadModal } from '../components/storage/StorageUploadModal';
import { StorageFileInspectorModal } from '../components/storage/StorageFileInspectorModal';
import { StorageDeleteConfirmModal } from '../components/storage/StorageDeleteConfirmModal';

type ViewMode = 'grid' | 'list';
type SortPreset =
  | 'name_asc'
  | 'name_desc'
  | 'updated_desc'
  | 'updated_asc'
  | 'size_desc'
  | 'size_asc';

function parseSortPreset(preset: SortPreset): {
  field: StorageSortField;
  order: StorageSortOrder;
} {
  switch (preset) {
    case 'name_desc':
      return { field: 'name', order: 'desc' };
    case 'updated_desc':
      return { field: 'updated_at', order: 'desc' };
    case 'updated_asc':
      return { field: 'updated_at', order: 'asc' };
    case 'size_desc':
      return { field: 'size', order: 'desc' };
    case 'size_asc':
      return { field: 'size', order: 'asc' };
    case 'name_asc':
    default:
      return { field: 'name', order: 'asc' };
  }
}

async function copyStringToClipboard(value: string): Promise<boolean> {
  if (!value) return false;
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Fallback for restricted contexts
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

function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return '—';
  return new Date(ts).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}

function pickNonImageIcon(mimeType: string, ext: string): React.ElementType {
  const lower = mimeType.toLowerCase();
  if (lower.startsWith('video/') || ['mp4', 'webm', 'mov'].includes(ext)) return FileVideo;
  if (lower.startsWith('audio/') || ['mp3', 'wav', 'ogg'].includes(ext)) return FileAudio;
  if (['zip', 'tar', 'gz', 'rar', '7z'].includes(ext) || lower.includes('zip')) return FileArchive;
  if (
    ['json', 'js', 'ts', 'html', 'css', 'xml', 'sql', 'md'].includes(ext) ||
    lower.includes('json')
  ) {
    return FileCode;
  }
  return FileText;
}

export const StorageManagerPage: React.FC = () => {
  const navigate = useNavigate();
  const currentUser = authService.getCurrentUser();

  // Buckets state
  const [buckets, setBuckets] = useState<StorageBucketSummary[]>([]);
  const [bucketsLoading, setBucketsLoading] = useState(true);
  const [bucketsError, setBucketsError] = useState<string | null>(null);
  const [bucketCatalogRestricted, setBucketCatalogRestricted] = useState(false);
  const [catalogNotice, setCatalogNotice] = useState<string | null>(null);
  const [showRlsHelpDetails, setShowRlsHelpDetails] = useState(false);

  // Manual connect existing bucket input (read-only)
  const [manualBucketInput, setManualBucketInput] = useState('');
  const [connectingManualBucket, setConnectingManualBucket] = useState(false);
  const [manualBucketError, setManualBucketError] = useState<string | null>(null);

  // Selected bucket & folder state
  const [selectedBucketId, setSelectedBucketId] = useState<string | null>(null);
  const [currentFolder, setCurrentFolder] = useState<string>('');

  // Directory items & pagination
  const [folders, setFolders] = useState<StorageObjectEntry[]>([]);
  const [files, setFiles] = useState<StorageObjectEntry[]>([]);
  const [dirLoading, setDirLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [dirError, setDirError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [nextOffset, setNextOffset] = useState(0);

  // Search, filter, sort, view mode
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<StorageFileCategoryFilter>('all');
  const [sortPreset, setSortPreset] = useState<SortPreset>('name_asc');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  // Private bucket thumbnail signed URL map & broken image tracking
  const [privateThumbMap, setPrivateThumbMap] = useState<
    Record<string, { signedUrl: string; expiresAtIso: string }>
  >({});
  const [brokenThumbPaths, setBrokenThumbPaths] = useState<Record<string, boolean>>({});
  const [replacedCacheTokens, setReplacedCacheTokens] = useState<Record<string, number>>({});

  // Quick copy state
  const [copiedPathKey, setCopiedPathKey] = useState<string | null>(null);
  const [copyingPrivatePath, setCopyingPrivatePath] = useState<string | null>(null);

  // Modals & drawers
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [workspaceDroppedFiles, setWorkspaceDroppedFiles] = useState<File[]>([]);
  const [isWorkspaceDragOver, setIsWorkspaceDragOver] = useState(false);
  const [inspectedEntry, setInspectedEntry] = useState<StorageObjectEntry | null>(null);
  const [deleteTargetEntry, setDeleteTargetEntry] = useState<StorageObjectEntry | null>(null);

  // Toast feedback
  const [toast, setToast] = useState<{
    text: string;
    type: 'success' | 'error' | 'info';
  } | null>(null);

  const showToast = useCallback(
    (text: string, type: 'success' | 'error' | 'info' = 'success') => {
      setToast({ text, type });
      setTimeout(() => {
        setToast((curr) => (curr?.text === text ? null : curr));
      }, 3600);
    },
    []
  );

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 260);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const activeBucket = useMemo(
    () => buckets.find((b) => b.id === selectedBucketId) || null,
    [buckets, selectedBucketId]
  );

  // Load accessible buckets on mount
  const loadBuckets = useCallback(async (keepSelected: boolean = true) => {
    setBucketsLoading(true);
    setBucketsError(null);

    const res = await storageManagerService.discoverBuckets();
    setBucketsLoading(false);

    if (!res.ok) {
      setBucketsError(res.error || 'Failed to discover Supabase Storage buckets.');
      return;
    }

    setBuckets(res.buckets);
    setBucketCatalogRestricted(res.bucketCatalogRestricted);
    setCatalogNotice(res.catalogNotice);

    setSelectedBucketId((prev) => {
      if (keepSelected && prev && res.buckets.some((b) => b.id === prev)) {
        return prev;
      }
      return res.buckets[0]?.id ?? null;
    });
  }, []);

  useEffect(() => {
    loadBuckets(false);
  }, [loadBuckets]);

  // Fetch directory contents for active bucket + folder
  const fetchDirectoryContents = useCallback(
    async (options: { append?: boolean; startOffset?: number } = {}) => {
      if (!selectedBucketId) {
        setFolders([]);
        setFiles([]);
        setHasMore(false);
        setNextOffset(0);
        return;
      }

      const append = Boolean(options.append);
      const offset = append ? (options.startOffset ?? 0) : 0;
      const { field, order } = parseSortPreset(sortPreset);

      if (append) {
        setLoadingMore(true);
      } else {
        setDirLoading(true);
        setDirError(null);
      }

      const res = await storageManagerService.listDirectory({
        bucketId: selectedBucketId,
        folderPath: currentFolder,
        limit: STORAGE_PAGE_SIZE,
        offset,
        sortField: field,
        sortOrder: order,
        search: debouncedSearch || undefined,
      });

      if (append) {
        setLoadingMore(false);
      } else {
        setDirLoading(false);
      }

      if (!res.ok) {
        setDirError(res.error || 'Failed to list files in this folder.');
        if (!append) {
          setFolders([]);
          setFiles([]);
          setHasMore(false);
          setNextOffset(0);
        }
        return;
      }

      if (append) {
        setFolders((prev) => {
          const seen = new Set(prev.map((f) => f.fullPath));
          return [...prev, ...res.folders.filter((f) => !seen.has(f.fullPath))];
        });
        setFiles((prev) => {
          const seen = new Set(prev.map((f) => f.fullPath));
          return [...prev, ...res.files.filter((f) => !seen.has(f.fullPath))];
        });
      } else {
        setFolders(res.folders);
        setFiles(res.files);
      }

      setHasMore(res.hasMore);
      setNextOffset(res.nextOffset);
    },
    [selectedBucketId, currentFolder, sortPreset, debouncedSearch]
  );

  useEffect(() => {
    fetchDirectoryContents({ append: false, startOffset: 0 });
  }, [fetchDirectoryContents]);

  // Batch-load temporary signed thumbnail URLs when browsing a non-public bucket
  useEffect(() => {
    if (!activeBucket || activeBucket.accessMode === 'public' || files.length === 0) {
      return;
    }

    const imagePathsNeeded = files
      .filter((f) => f.isImage && !privateThumbMap[f.fullPath])
      .map((f) => f.fullPath);

    if (imagePathsNeeded.length === 0) return;

    let cancelled = false;
    storageManagerService
      .createSignedThumbnailMap(activeBucket.id, imagePathsNeeded, 900)
      .then((newMap) => {
        if (!cancelled && Object.keys(newMap).length > 0) {
          setPrivateThumbMap((prev) => ({ ...prev, ...newMap }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeBucket, files, privateThumbMap]);

  const handleSelectBucket = (bucketId: string) => {
    if (bucketId !== selectedBucketId) {
      setSelectedBucketId(bucketId);
      setCurrentFolder('');
      setSearchInput('');
      setDebouncedSearch('');
      setPrivateThumbMap({});
      setBrokenThumbPaths({});
    }
    setIsMobileMenuOpen(false);
  };

  const handleNavigateFolder = (nextFolderPath: string) => {
    setCurrentFolder(nextFolderPath);
    setSearchInput('');
    setDebouncedSearch('');
  };

  const handleConnectManualBucket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualBucketInput.trim() || connectingManualBucket) return;

    setConnectingManualBucket(true);
    setManualBucketError(null);

    const res = await storageManagerService.connectExistingBucketById(manualBucketInput);
    setConnectingManualBucket(false);

    if (!res.ok || !res.bucket) {
      setManualBucketError(res.error || 'Could not inspect bucket.');
      return;
    }

    const connected = res.bucket;
    setBuckets((prev) => {
      if (prev.some((b) => b.id === connected.id)) return prev;
      return [...prev, connected];
    });
    setSelectedBucketId(connected.id);
    setCurrentFolder('');
    setManualBucketInput('');
    setIsMobileMenuOpen(false);
    showToast(`Connected existing bucket "${connected.id}".`, 'success');
  };

  const handleLogout = async () => {
    await authService.logout();
    navigate('/');
  };

  const handleQuickCopyUrl = async (entry: StorageObjectEntry) => {
    if (!activeBucket) return;

    if (activeBucket.accessMode === 'public') {
      const publicUrl = storageManagerService.getPublicFileUrl(activeBucket.id, entry.fullPath);
      if (!publicUrl) {
        showToast('Could not build public URL for this file.', 'error');
        return;
      }
      const ok = await copyStringToClipboard(publicUrl);
      if (ok) {
        setCopiedPathKey(entry.fullPath);
        setTimeout(() => {
          setCopiedPathKey((curr) => (curr === entry.fullPath ? null : curr));
        }, 2200);
        showToast(`Copied permanent public URL for "${entry.name}".`, 'success');
      } else {
        showToast('Clipboard permission denied. Open file details to copy manually.', 'error');
      }
      return;
    }

    // Private bucket: generate a 1-hour temporary signed URL explicitly labeled as expiring
    setCopyingPrivatePath(entry.fullPath);
    const signedRes = await storageManagerService.createSignedFileUrl(
      activeBucket.id,
      entry.fullPath,
      3600
    );
    setCopyingPrivatePath(null);

    if (!signedRes.ok || !signedRes.signedUrl) {
      showToast(signedRes.error || 'Could not generate temporary signed URL.', 'error');
      return;
    }

    const ok = await copyStringToClipboard(signedRes.signedUrl);
    if (ok) {
      setCopiedPathKey(entry.fullPath);
      setTimeout(() => {
        setCopiedPathKey((curr) => (curr === entry.fullPath ? null : curr));
      }, 2200);
      showToast(`Copied temporary 1-hour signed URL for "${entry.name}" (expires in 60m).`, 'info');
    } else {
      showToast('Clipboard permission denied. Open file details to copy manually.', 'error');
    }
  };

  const getThumbnailUrlForEntry = (entry: StorageObjectEntry): string | null => {
    if (!activeBucket || !entry.isImage) return null;
    if (activeBucket.accessMode === 'public') {
      const base = storageManagerService.getPublicFileUrl(activeBucket.id, entry.fullPath);
      if (!base) return null;
      const token = replacedCacheTokens[entry.fullPath];
      if (token) {
        const sep = base.includes('?') ? '&' : '?';
        return `${base}${sep}v=${token}`;
      }
      return base;
    }
    return privateThumbMap[entry.fullPath]?.signedUrl || null;
  };

  const getDirectOpenUrlForEntry = (entry: StorageObjectEntry): string | null => {
    if (!activeBucket) return null;
    if (activeBucket.accessMode === 'public') {
      return storageManagerService.getPublicFileUrl(activeBucket.id, entry.fullPath);
    }
    return privateThumbMap[entry.fullPath]?.signedUrl || null;
  };

  // Filtered folders and files based on categoryFilter + instant client search refinement
  const visibleFolders = useMemo(() => {
    if (categoryFilter === 'images' || categoryFilter === 'documents') return [];
    const q = searchInput.trim().toLowerCase();
    if (!q) return folders;
    return folders.filter((f) => f.name.toLowerCase().includes(q));
  }, [folders, categoryFilter, searchInput]);

  const visibleFiles = useMemo(() => {
    if (categoryFilter === 'folders') return [];
    const q = searchInput.trim().toLowerCase();
    return files.filter((f) => {
      if (q && !f.name.toLowerCase().includes(q)) return false;
      if (categoryFilter === 'images') return f.isImage;
      if (categoryFilter === 'documents') return !f.isImage;
      return true;
    });
  }, [files, categoryFilter, searchInput]);

  const breadcrumbSegments = useMemo(() => splitPathSegments(currentFolder), [currentFolder]);

  const renderSidebarContent = () => (
    <div className="flex flex-col justify-between h-full space-y-6">
      <div className="space-y-5">
        {/* Return to CMS Dashboard */}
        <div>
          <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8A6D53]">
            Navigation
          </div>
          <Link
            to="/admin"
            onClick={() => setIsMobileMenuOpen(false)}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs sm:text-sm font-medium text-[#3B2818] hover:bg-[#EFE6D5] transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <ArrowLeft className="w-4 h-4 text-[#9A3B16] shrink-0" />
              <span className="truncate">Studio CMS Dashboard</span>
            </div>
          </Link>
        </div>

        {/* Storage Buckets List */}
        <div className="space-y-1.5">
          <div className="px-2.5 pb-1 flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8A6D53]">
              Storage Buckets ({buckets.length})
            </span>
            <button
              type="button"
              onClick={() => loadBuckets(true)}
              disabled={bucketsLoading}
              title="Refresh bucket list"
              aria-label="Refresh bucket list"
              className="p-1 rounded hover:bg-[#EFE6D5] text-[#7E6248] hover:text-[#1F130A] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${bucketsLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {bucketsLoading && buckets.length === 0 ? (
            <div className="px-3 py-4 text-xs text-[#7E6248] flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#9A3B16]" />
              <span>Discovering buckets...</span>
            </div>
          ) : buckets.length === 0 ? (
            <div className="px-3 py-3 rounded-lg bg-[#F3ECE0] border border-[#DFD2BD] text-xs text-[#593E28] leading-relaxed">
              No accessible buckets returned. Use the connect box below or apply the storage RLS
              migration.
            </div>
          ) : (
            <div className="space-y-1">
              {buckets.map((bucket) => {
                const isSelected = bucket.id === selectedBucketId;
                return (
                  <button
                    key={bucket.id}
                    type="button"
                    onClick={() => handleSelectBucket(bucket.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer text-left ${
                      isSelected
                        ? 'bg-[#1F130A] text-[#FCF9F3]'
                        : 'text-[#3B2818] hover:bg-[#EFE6D5]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <HardDrive
                        className={`w-4 h-4 shrink-0 ${
                          isSelected ? 'text-[#E5A98A]' : 'text-[#9A3B16]'
                        }`}
                      />
                      <span className="truncate font-mono text-xs">{bucket.id}</span>
                    </div>

                    <span
                      className={`text-[10px] font-mono uppercase px-1.5 py-0.5 rounded shrink-0 ${
                        isSelected
                          ? 'bg-white/12 text-[#E5D9C5]'
                          : bucket.accessMode === 'public'
                            ? 'bg-[#E8F3EE] text-[#2D6A4F]'
                            : 'bg-[#FFFBEB] text-[#92400E]'
                      }`}
                    >
                      {bucket.accessMode === 'public'
                        ? 'Public'
                        : bucket.accessMode === 'private'
                          ? 'Private'
                          : 'Restricted'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Connect Existing Unlisted Bucket Read-Only */}
        <div className="pt-2 border-t border-[#EAE0CE] space-y-2">
          <div className="px-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8A6D53]">
            Open Existing Bucket by ID
          </div>
          <form onSubmit={handleConnectManualBucket} className="space-y-1.5">
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={manualBucketInput}
                onChange={(e) => {
                  setManualBucketInput(e.target.value);
                  setManualBucketError(null);
                }}
                placeholder="e.g. private-media"
                aria-label="Existing bucket ID"
                className="flex-1 min-w-0 bg-white text-[#1F130A] placeholder-[#9B8269] font-mono text-xs px-2.5 py-1.5 rounded-lg border border-[#D5C5AC] focus:outline-none focus:border-[#9A3B16]"
              />
              <button
                type="submit"
                disabled={!manualBucketInput.trim() || connectingManualBucket}
                className="px-2.5 py-1.5 rounded-lg bg-[#F3ECE0] hover:bg-[#E7DDD0] disabled:opacity-50 border border-[#D5C5AC] text-[#1F130A] text-xs font-semibold cursor-pointer shrink-0"
              >
                {connectingManualBucket ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
            {manualBucketError && (
              <p className="text-[11px] text-[#991B1B] leading-snug">{manualBucketError}</p>
            )}
          </form>
        </div>

        {/* Supabase Dashboard Quick Link */}
        <div>
          <a
            href="https://supabase.com/dashboard/project/yjrdbggomigcotijziqf/storage/buckets"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-[#2D6A4F] hover:bg-[#E8F3EE] transition-colors"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Database className="w-4 h-4 shrink-0" />
              <span className="truncate">Supabase Storage Console</span>
            </div>
            <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-75" />
          </a>
        </div>
      </div>

      {/* Bottom Session Footer */}
      <div className="space-y-4 pt-4 border-t border-[#DFD2BD]">
        <div className="px-2.5 space-y-1 text-[11px] text-[#7E6248]">
          <div className="flex items-center justify-between font-semibold text-[#1F130A]">
            <span>Storage Backend</span>
            <span className={isSupabaseConfigured() ? 'text-[#2D6A4F]' : 'text-[#B45309]'}>
              {isSupabaseConfigured() ? 'Connected' : 'Unconfigured'}
            </span>
          </div>
          <p className="text-[10px] leading-relaxed text-[#8A6D53]">
            Authenticated admin operations enforce Supabase Storage RLS.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Link
            to="/"
            className="px-3 py-2 rounded-lg bg-[#F3ECE0] hover:bg-[#E7DDD0] border border-[#D5C5AC] text-[#1F130A] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Live Site</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="px-3 py-2 rounded-lg bg-[#1F130A] hover:bg-[#352112] text-[#FCF9F3] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="h-dvh w-full max-w-full flex flex-col overflow-hidden bg-[#F7F2E8] text-[#1F130A] relative">
      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-20 right-4 sm:right-6 z-50 max-w-sm">
          <div
            className={`px-4 py-3 rounded-xl border shadow-[0_12px_32px_rgba(31,19,10,0.16)] flex items-center gap-2.5 text-xs sm:text-sm font-medium ${
              toast.type === 'error'
                ? 'bg-[#FDF2F2] border-[#F2C6C6] text-[#991B1B]'
                : toast.type === 'info'
                  ? 'bg-[#FFFBEB] border-[#F5D589] text-[#78350F]'
                  : 'bg-[#FCF9F3] border-[#C7B498] text-[#1F130A]'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0 text-[#991B1B]" />
            ) : toast.type === 'info' ? (
              <Info className="w-4 h-4 shrink-0 text-[#B45309]" />
            ) : (
              <div className="w-5 h-5 rounded-full bg-[#2D6A4F] text-white flex items-center justify-center shrink-0">
                <Check className="w-3 h-3 stroke-[2.5]" />
              </div>
            )}
            <span className="leading-snug">{toast.text}</span>
          </div>
        </div>
      )}

      {/* Mobile Navigation Drawer */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-[#1F130A]/55 backdrop-blur-[2px]"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="fixed inset-y-0 left-0 w-[300px] max-w-[85vw] bg-[#FCF9F3] border-r border-[#DFD2BD] shadow-2xl z-50 flex flex-col p-4 overflow-y-auto">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#DFD2BD]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#1F130A] text-[#FCF9F3] flex items-center justify-center">
                  <Shield className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-display text-sm font-medium text-[#1F130A] leading-none">
                    Storage Manager
                  </div>
                  <div className="text-[10px] text-[#8A6D53] mt-1">Buckets &amp; Navigation</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(false)}
                aria-label="Close storage navigation menu"
                className="w-8 h-8 rounded-lg border border-[#DFD2BD] text-[#593E28] hover:text-[#1F130A] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1">{renderSidebarContent()}</div>
          </div>
        </div>
      )}

      {/* Admin Top Header */}
      <header className="fixed top-0 left-0 right-0 w-full z-30 h-14 sm:h-16 bg-[#1A0F08] border-b border-white/10 px-4 sm:px-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/10 text-[#E5A98A] flex items-center justify-center shrink-0">
            <HardDrive className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm sm:text-base font-medium text-[#F8F3EB] leading-tight truncate">
              Storage Manager
              {activeBucket ? (
                <span className="font-mono text-xs text-[#D7C4AC] ml-2">
                  / {activeBucket.id}
                </span>
              ) : null}
            </div>
            <div className="text-[11px] text-[#B8A28B] truncate">
              {currentUser?.email || 'Authenticated Administrator'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            to="/admin"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-[#F8F3EB] text-xs font-medium transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Studio CMS</span>
          </Link>

          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(true)}
            className="admin-mobile-menu-btn lg:!hidden w-9 h-9 rounded-lg bg-white/10 hover:bg-white/15 text-[#F8F3EB] items-center justify-center cursor-pointer shrink-0 transition-colors"
            aria-label="Open storage navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="w-full flex-1 mt-14 sm:mt-16 flex overflow-hidden relative z-10">
        {/* Desktop Bucket Sidebar */}
        <aside className="hidden lg:flex flex-col w-64 xl:w-72 shrink-0 h-full border-r border-[#DFD2BD] bg-[#FCF9F3] overflow-y-auto p-4 z-20">
          {renderSidebarContent()}
        </aside>

        {/* Main Storage Browser Area */}
        <main className="flex-1 h-full overflow-y-auto overflow-x-hidden p-4 sm:p-6 lg:p-8 bg-[#F7F2E8] min-w-0 flex flex-col justify-between">
          <div className="max-w-6xl w-full mx-auto space-y-4">
            {/* Global Bucket Discovery Error */}
            {bucketsError && (
              <div className="p-4 rounded-xl bg-[#FDF2F2] border border-[#F2C6C6] text-[#991B1B] text-xs sm:text-sm flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{bucketsError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => loadBuckets(false)}
                  className="px-3 py-1.5 rounded-lg bg-white border border-[#F2C6C6] text-[#991B1B] text-xs font-semibold shrink-0 cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Bucket Catalog RLS Notice (when storage.buckets SELECT policy is not yet applied) */}
            {bucketCatalogRestricted && catalogNotice && (
              <div className="p-3.5 sm:p-4 rounded-xl bg-[#FCF9F3] border border-[#DFD2BD] text-xs text-[#593E28] space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <Info className="w-4 h-4 text-[#9A3B16] shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{catalogNotice}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowRlsHelpDetails((v) => !v)}
                    className="self-start sm:self-auto px-2.5 py-1 rounded-md bg-[#F3ECE0] hover:bg-[#E7DDD0] border border-[#D5C5AC] text-[#1F130A] text-[11px] font-semibold shrink-0 cursor-pointer"
                  >
                    {showRlsHelpDetails ? 'Hide Policy Guide' : 'Minimum Permissions'}
                  </button>
                </div>

                {showRlsHelpDetails && (
                  <div className="pt-2 border-t border-[#EAE0CE] text-[11px] text-[#3B2818] space-y-1.5 leading-relaxed">
                    <p>
                      To enable full bucket auto-discovery and file management for authenticated
                      administrators without exposing write access to anonymous visitors, apply{' '}
                      <code className="font-mono bg-[#F3ECE0] px-1.5 py-0.5 rounded">
                        supabase/migrations/20261103_storage_manager_admin_policies.sql
                      </code>{' '}
                      in your Supabase SQL Editor:
                    </p>
                    <ul className="list-disc pl-5 space-y-0.5">
                      <li>
                        <code className="font-mono">SELECT</code> on{' '}
                        <code className="font-mono">storage.buckets</code> for{' '}
                        <code className="font-mono">authenticated</code> admins (read-only bucket
                        list; buckets are never created or deleted from the client).
                      </li>
                      <li>
                        <code className="font-mono">SELECT, INSERT, UPDATE, DELETE</code> on{' '}
                        <code className="font-mono">storage.objects</code> for{' '}
                        <code className="font-mono">authenticated</code> admins.
                      </li>
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Mobile Quick Bucket Switcher Strip */}
            {buckets.length > 0 && (
              <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto pb-1">
                {buckets.map((b) => {
                  const active = b.id === selectedBucketId;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => handleSelectBucket(b.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium border shrink-0 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#1F130A] text-[#FCF9F3] border-[#1F130A]'
                          : 'bg-[#FCF9F3] text-[#3B2818] border-[#DFD2BD]'
                      }`}
                    >
                      {b.id}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Active Bucket Workspace */}
            {activeBucket ? (
              <>
                {/* Workspace Header Card: Bucket Meta + Breadcrumbs + Upload Trigger */}
                <div className="p-4 bg-[#FCF9F3] rounded-xl border border-[#DFD2BD] space-y-3.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h1 className="font-display text-lg sm:text-xl font-medium text-[#1F130A] truncate">
                          {activeBucket.name}
                        </h1>
                        {activeBucket.accessMode === 'public' ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded bg-[#E8F3EE] text-[#2D6A4F] border border-[#BFE0D0]">
                            <Globe className="w-3 h-3" />
                            Public Bucket
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded bg-[#FFFBEB] text-[#92400E] border border-[#F5D589]">
                            <Lock className="w-3 h-3" />
                            Private / Signed Access
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#7E6248] mt-0.5">
                        {activeBucket.accessMode === 'public'
                          ? 'Files use permanent public URLs suitable for published articles, banners, and profiles.'
                          : 'Files require finite-expiration signed URLs for preview and temporary sharing.'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => fetchDirectoryContents({ append: false, startOffset: 0 })}
                        disabled={dirLoading}
                        className="px-3 py-2 rounded-lg bg-[#F3ECE0] hover:bg-[#E7DDD0] disabled:opacity-50 border border-[#D5C5AC] text-[#1F130A] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${dirLoading ? 'animate-spin' : ''}`} />
                        <span>Refresh</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsUploadModalOpen(true)}
                        className="px-3.5 py-2 rounded-lg bg-[#1F130A] hover:bg-[#352112] text-[#FCF9F3] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Upload className="w-3.5 h-3.5 text-[#E5A98A]" />
                        <span>Upload Files</span>
                      </button>
                    </div>
                  </div>

                  {/* Breadcrumb Navigation Bar */}
                  <div className="pt-3 border-t border-[#EAE0CE] flex items-center gap-1.5 flex-wrap text-xs">
                    <button
                      type="button"
                      disabled={!currentFolder}
                      onClick={() => handleNavigateFolder(getParentFolderPath(currentFolder))}
                      title="Go to parent folder"
                      className="px-2 py-1 rounded-md bg-[#F3ECE0] hover:bg-[#E7DDD0] disabled:opacity-40 border border-[#D5C5AC] text-[#1F130A] inline-flex items-center gap-1 font-semibold cursor-pointer disabled:cursor-not-allowed transition-colors mr-1"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                      <span>Up</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleNavigateFolder('')}
                      className={`px-2 py-1 rounded-md font-mono transition-colors cursor-pointer ${
                        !currentFolder
                          ? 'bg-[#1F130A] text-[#FCF9F3] font-semibold'
                          : 'text-[#593E28] hover:bg-[#EFE6D5]'
                      }`}
                    >
                      {activeBucket.id}
                    </button>

                    {breadcrumbSegments.map((seg, idx) => {
                      const isLast = idx === breadcrumbSegments.length - 1;
                      return (
                        <React.Fragment key={seg.fullPath}>
                          <ChevronRight className="w-3.5 h-3.5 text-[#9B8269] shrink-0" />
                          <button
                            type="button"
                            onClick={() => handleNavigateFolder(seg.fullPath)}
                            className={`px-2 py-1 rounded-md font-mono max-w-[220px] truncate transition-colors cursor-pointer ${
                              isLast
                                ? 'bg-[#1F130A] text-[#FCF9F3] font-semibold'
                                : 'text-[#593E28] hover:bg-[#EFE6D5]'
                            }`}
                            title={seg.label}
                          >
                            {seg.label}
                          </button>
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>

                {/* Inline Drag-and-Drop Area */}
                <div
                  onDragEnter={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsWorkspaceDragOver(true);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsWorkspaceDragOver(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsWorkspaceDragOver(false);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsWorkspaceDragOver(false);
                    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
                      setWorkspaceDroppedFiles(Array.from(e.dataTransfer.files));
                      setIsUploadModalOpen(true);
                    }
                  }}
                  onClick={() => {
                    setWorkspaceDroppedFiles([]);
                    setIsUploadModalOpen(true);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setWorkspaceDroppedFiles([]);
                      setIsUploadModalOpen(true);
                    }
                  }}
                  className={`px-4 py-3 rounded-xl border-2 border-dashed flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs cursor-pointer transition-colors ${
                    isWorkspaceDragOver
                      ? 'border-[#9A3B16] bg-[#F7ECE3] text-[#1F130A]'
                      : 'border-[#CBB89D] bg-[#FAF6EE] hover:border-[#9A3B16]/70 text-[#593E28]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Upload className="w-4 h-4 text-[#9A3B16] shrink-0" />
                    <span className="truncate">
                      Drag &amp; drop files here to upload into{' '}
                      <strong className="font-mono text-[#1F130A]">
                        {activeBucket.id}/{currentFolder || '(root)'}
                      </strong>
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-[#9A3B16] shrink-0">
                    Or click to select files &rarr;
                  </span>
                </div>

                {/* Search, Category Filter, Sort & View Mode Toolbar */}
                <div className="p-3.5 bg-[#FCF9F3] rounded-xl border border-[#DFD2BD] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  {/* Search Input */}
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-4 h-4 text-[#8A6D53] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Search file or folder names in current directory..."
                      aria-label="Search files and folders"
                      className="w-full bg-white text-[#1F130A] placeholder-[#9B8269] text-xs sm:text-sm pl-9 pr-8 py-2 rounded-lg border border-[#D5C5AC] focus:outline-none focus:border-[#9A3B16]"
                    />
                    {searchInput && (
                      <button
                        type="button"
                        onClick={() => setSearchInput('')}
                        aria-label="Clear search"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8A6D53] hover:text-[#1F130A] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Filter + Sort + View Controls */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-lg border border-[#D5C5AC] bg-[#F3ECE0] p-0.5 text-xs">
                      {(
                        [
                          { id: 'all', label: 'All' },
                          { id: 'folders', label: 'Folders' },
                          { id: 'images', label: 'Images' },
                          { id: 'documents', label: 'Other' },
                        ] as { id: StorageFileCategoryFilter; label: string }[]
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setCategoryFilter(tab.id)}
                          className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                            categoryFilter === tab.id
                              ? 'bg-[#1F130A] text-[#FCF9F3]'
                              : 'text-[#593E28] hover:text-[#1F130A]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <select
                      value={sortPreset}
                      onChange={(e) => setSortPreset(e.target.value as SortPreset)}
                      aria-label="Sort files"
                      className="bg-white text-[#1F130A] text-xs font-medium px-2.5 py-1.5 rounded-lg border border-[#D5C5AC] focus:outline-none focus:border-[#9A3B16]"
                    >
                      <option value="name_asc">Name (A–Z)</option>
                      <option value="name_desc">Name (Z–A)</option>
                      <option value="updated_desc">Modified (Newest)</option>
                      <option value="updated_asc">Modified (Oldest)</option>
                      <option value="size_desc">Size (Largest)</option>
                      <option value="size_asc">Size (Smallest)</option>
                    </select>

                    <div className="inline-flex rounded-lg border border-[#D5C5AC] bg-[#F3ECE0] p-0.5">
                      <button
                        type="button"
                        onClick={() => setViewMode('grid')}
                        aria-label="Grid view"
                        title="Grid view"
                        className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                          viewMode === 'grid'
                            ? 'bg-[#1F130A] text-[#FCF9F3]'
                            : 'text-[#593E28] hover:text-[#1F130A]'
                        }`}
                      >
                        <LayoutGrid className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode('list')}
                        aria-label="List view"
                        title="List view"
                        className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                          viewMode === 'list'
                            ? 'bg-[#1F130A] text-[#FCF9F3]'
                            : 'text-[#593E28] hover:text-[#1F130A]'
                        }`}
                      >
                        <List className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Directory Error State */}
                {dirError && (
                  <div className="p-4 rounded-xl bg-[#FDF2F2] border border-[#F2C6C6] text-[#991B1B] text-xs sm:text-sm flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <div className="font-semibold">Unable to read folder contents</div>
                      <div>{dirError}</div>
                    </div>
                  </div>
                )}

                {/* Directory Loading State */}
                {dirLoading ? (
                  <div className="py-16 bg-[#FCF9F3] rounded-xl border border-[#DFD2BD] text-center space-y-3">
                    <Loader2 className="w-7 h-7 text-[#9A3B16] animate-spin mx-auto" />
                    <div className="text-xs sm:text-sm font-medium text-[#7E6248]">
                      Loading objects in {activeBucket.id}
                      {currentFolder ? `/${currentFolder}` : ''}...
                    </div>
                  </div>
                ) : !dirError && visibleFolders.length === 0 && visibleFiles.length === 0 ? (
                  /* Empty Folder / Empty Search State */
                  <div className="py-14 px-4 bg-[#FCF9F3] rounded-xl border border-[#DFD2BD] text-center space-y-3">
                    <div className="w-11 h-11 rounded-xl bg-[#F3ECE0] border border-[#DFD2BD] text-[#9A3B16] flex items-center justify-center mx-auto">
                      <FolderOpen className="w-5 h-5" />
                    </div>
                    <h2 className="font-display text-lg font-medium text-[#1F130A]">
                      {searchInput || categoryFilter !== 'all'
                        ? 'No Matching Items Found'
                        : 'This Folder Is Empty'}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#7E6248] max-w-md mx-auto leading-relaxed">
                      {searchInput || categoryFilter !== 'all'
                        ? 'Try clearing your search query or switching the file type filter.'
                        : activeBucket.id === 'assets' && !currentFolder
                          ? 'No objects were returned for this folder. Note: if objects exist in "assets", ensure authenticated admins have a SELECT policy on storage.objects.'
                          : `No files or subfolders exist yet in "${activeBucket.id}${currentFolder ? `/${currentFolder}` : ''}".`}
                    </p>
                    <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
                      {(searchInput || categoryFilter !== 'all') && (
                        <button
                          type="button"
                          onClick={() => {
                            setSearchInput('');
                            setCategoryFilter('all');
                          }}
                          className="px-3.5 py-2 rounded-lg bg-[#F3ECE0] hover:bg-[#E7DDD0] border border-[#D5C5AC] text-[#1F130A] text-xs font-semibold cursor-pointer"
                        >
                          Reset Filters
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setIsUploadModalOpen(true)}
                        className="px-4 py-2 rounded-lg bg-[#1F130A] hover:bg-[#352112] text-[#FCF9F3] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5 text-[#E5A98A]" />
                        <span>Upload Files Here</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-5">
                    {/* Subfolders Section */}
                    {visibleFolders.length > 0 && (
                      <div className="space-y-2.5">
                        <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7E6248] px-1">
                          Folders ({visibleFolders.length})
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
                          {visibleFolders.map((folder) => (
                            <button
                              key={folder.fullPath}
                              type="button"
                              onClick={() => handleNavigateFolder(folder.fullPath)}
                              className="group p-3.5 rounded-xl bg-[#FCF9F3] hover:bg-[#F3ECE0] border border-[#DFD2BD] hover:border-[#C5B194] flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-9 h-9 rounded-lg bg-[#F3ECE0] group-hover:bg-white border border-[#DFD2BD] text-[#9A3B16] flex items-center justify-center shrink-0">
                                  <Folder className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                  <div
                                    className="text-xs sm:text-sm font-semibold text-[#1F130A] truncate"
                                    title={folder.name}
                                  >
                                    {folder.name}
                                  </div>
                                  <div className="text-[11px] text-[#8A6D53]">Folder</div>
                                </div>
                              </div>
                              <ChevronRight className="w-4 h-4 text-[#8A6D53] group-hover:text-[#1F130A] shrink-0" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Files Section */}
                    {visibleFiles.length > 0 && (
                      <div className="space-y-2.5">
                        <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7E6248] px-1">
                          Files ({visibleFiles.length}
                          {hasMore ? '+' : ''})
                        </div>

                        {viewMode === 'grid' ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5">
                            {visibleFiles.map((file) => {
                              const thumbUrl = getThumbnailUrlForEntry(file);
                              const openUrl = getDirectOpenUrlForEntry(file);
                              const isBroken = Boolean(brokenThumbPaths[file.fullPath]);
                              const NonImgIcon = pickNonImageIcon(file.mimeType, file.extension);
                              const isCopied = copiedPathKey === file.fullPath;
                              const isGeneratingCopy = copyingPrivatePath === file.fullPath;

                              return (
                                <div
                                  key={file.fullPath}
                                  className="rounded-xl bg-[#FCF9F3] border border-[#DFD2BD] overflow-hidden flex flex-col justify-between"
                                >
                                  {/* Aspect-Preserved Thumbnail / File Preview Box */}
                                  <button
                                    type="button"
                                    onClick={() => setInspectedEntry(file)}
                                    className="w-full h-40 bg-[#EFE8DC] border-b border-[#E5D9C5] p-2.5 flex items-center justify-center relative cursor-pointer group overflow-hidden"
                                    title={`Inspect ${file.name}`}
                                  >
                                    {file.isImage && thumbUrl && !isBroken ? (
                                      <img
                                        src={thumbUrl}
                                        alt={file.name}
                                        loading="lazy"
                                        onError={() =>
                                          setBrokenThumbPaths((prev) => ({
                                            ...prev,
                                            [file.fullPath]: true,
                                          }))
                                        }
                                        className="max-h-full max-w-full w-auto h-auto object-contain rounded"
                                      />
                                    ) : (
                                      <div className="flex flex-col items-center justify-center gap-1.5 text-[#7E6248]">
                                        <div className="w-10 h-10 rounded-lg bg-white border border-[#DFD2BD] text-[#9A3B16] flex items-center justify-center">
                                          {file.isImage ? (
                                            <ImageIcon className="w-5 h-5" />
                                          ) : (
                                            <NonImgIcon className="w-5 h-5" />
                                          )}
                                        </div>
                                        <span className="text-[10px] font-mono uppercase tracking-wider">
                                          {file.extension || 'FILE'}
                                        </span>
                                      </div>
                                    )}

                                    {activeBucket.accessMode !== 'public' && file.isImage && (
                                      <span className="absolute top-2 left-2 text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#1F130A]/75 text-[#FCF9F3]">
                                        Signed
                                      </span>
                                    )}
                                  </button>

                                  {/* File Info & Action Bar */}
                                  <div className="p-3 space-y-2.5">
                                    <div>
                                      <button
                                        type="button"
                                        onClick={() => setInspectedEntry(file)}
                                        className="font-mono text-xs font-semibold text-[#1F130A] hover:text-[#9A3B16] truncate block w-full text-left cursor-pointer"
                                        title={file.name}
                                      >
                                        {file.name}
                                      </button>
                                      <div className="text-[11px] text-[#7E6248] flex items-center justify-between gap-2 mt-1">
                                        <span className="truncate">{file.mimeType}</span>
                                        <span className="font-mono shrink-0">
                                          {formatStorageBytes(file.sizeBytes)}
                                        </span>
                                      </div>
                                      <div className="text-[10px] text-[#8A6D53] mt-0.5">
                                        Modified: {formatShortDate(file.updatedAt)}
                                      </div>
                                    </div>

                                    <div className="pt-2 border-t border-[#EFE6D5] flex items-center justify-between gap-1">
                                      <div className="flex items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() => handleQuickCopyUrl(file)}
                                          disabled={isGeneratingCopy}
                                          title={
                                            activeBucket.accessMode === 'public'
                                              ? 'Copy public URL'
                                              : 'Generate & copy 1h signed URL'
                                          }
                                          className="px-2 py-1 rounded-md bg-[#F3ECE0] hover:bg-[#E7DDD0] border border-[#D5C5AC] text-[#1F130A] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                                        >
                                          {isGeneratingCopy ? (
                                            <Loader2 className="w-3 h-3 animate-spin" />
                                          ) : isCopied ? (
                                            <Check className="w-3 h-3 text-[#2D6A4F]" />
                                          ) : (
                                            <Copy className="w-3 h-3" />
                                          )}
                                          <span>{isCopied ? 'Copied' : 'Copy URL'}</span>
                                        </button>

                                        {openUrl ? (
                                          <a
                                            href={openUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            title="Open file in new tab"
                                            aria-label={`Open ${file.name} in new tab`}
                                            className="p-1.5 rounded-md bg-[#F3ECE0] hover:bg-[#E7DDD0] border border-[#D5C5AC] text-[#1F130A] inline-flex items-center justify-center transition-colors"
                                          >
                                            <ExternalLink className="w-3 h-3" />
                                          </a>
                                        ) : null}
                                      </div>

                                      <div className="flex items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() => setInspectedEntry(file)}
                                          title="Inspect, replace, rename, or move file"
                                          aria-label={`Manage ${file.name}`}
                                          className="p-1.5 rounded-md bg-[#F3ECE0] hover:bg-[#E7DDD0] border border-[#D5C5AC] text-[#3B2818] hover:text-[#1F130A] cursor-pointer transition-colors"
                                        >
                                          <Settings2 className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setDeleteTargetEntry(file)}
                                          title="Delete file"
                                          aria-label={`Delete ${file.name}`}
                                          className="p-1.5 rounded-md bg-[#FDF2F2] hover:bg-[#FCE4E4] border border-[#F2C6C6] text-[#991B1B] cursor-pointer transition-colors"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          /* High-Density Responsive List View */
                          <div className="rounded-xl bg-[#FCF9F3] border border-[#DFD2BD] overflow-hidden divide-y divide-[#EFE6D5]">
                            {visibleFiles.map((file) => {
                              const thumbUrl = getThumbnailUrlForEntry(file);
                              const openUrl = getDirectOpenUrlForEntry(file);
                              const isBroken = Boolean(brokenThumbPaths[file.fullPath]);
                              const NonImgIcon = pickNonImageIcon(file.mimeType, file.extension);
                              const isCopied = copiedPathKey === file.fullPath;
                              const isGeneratingCopy = copyingPrivatePath === file.fullPath;

                              return (
                                <div
                                  key={file.fullPath}
                                  className="p-3 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAF6EE] transition-colors"
                                >
                                  <div className="flex items-center gap-3 min-w-0 flex-1">
                                    <button
                                      type="button"
                                      onClick={() => setInspectedEntry(file)}
                                      className="w-11 h-11 rounded-lg bg-[#EFE8DC] border border-[#DFD2BD] flex items-center justify-center shrink-0 overflow-hidden cursor-pointer"
                                    >
                                      {file.isImage && thumbUrl && !isBroken ? (
                                        <img
                                          src={thumbUrl}
                                          alt={file.name}
                                          loading="lazy"
                                          onError={() =>
                                            setBrokenThumbPaths((prev) => ({
                                              ...prev,
                                              [file.fullPath]: true,
                                            }))
                                          }
                                          className="max-w-full max-h-full w-auto h-auto object-contain"
                                        />
                                      ) : file.isImage ? (
                                        <ImageIcon className="w-4 h-4 text-[#9A3B16]" />
                                      ) : (
                                        <NonImgIcon className="w-4 h-4 text-[#9A3B16]" />
                                      )}
                                    </button>

                                    <div className="min-w-0 flex-1">
                                      <button
                                        type="button"
                                        onClick={() => setInspectedEntry(file)}
                                        className="font-mono text-xs sm:text-sm font-semibold text-[#1F130A] hover:text-[#9A3B16] truncate block max-w-full text-left cursor-pointer"
                                        title={file.fullPath}
                                      >
                                        {file.name}
                                      </button>
                                      <div className="text-[11px] text-[#7E6248] flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-0.5">
                                        <span>{file.mimeType}</span>
                                        <span aria-hidden="true">&middot;</span>
                                        <span className="font-mono">
                                          {formatStorageBytes(file.sizeBytes)}
                                        </span>
                                        <span aria-hidden="true">&middot;</span>
                                        <span>Modified {formatShortDate(file.updatedAt)}</span>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center justify-end gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => handleQuickCopyUrl(file)}
                                      disabled={isGeneratingCopy}
                                      className="px-2.5 py-1.5 rounded-lg bg-[#F3ECE0] hover:bg-[#E7DDD0] border border-[#D5C5AC] text-[#1F130A] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                                    >
                                      {isGeneratingCopy ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      ) : isCopied ? (
                                        <Check className="w-3.5 h-3.5 text-[#2D6A4F]" />
                                      ) : (
                                        <Copy className="w-3.5 h-3.5" />
                                      )}
                                      <span>{isCopied ? 'Copied' : 'Copy URL'}</span>
                                    </button>

                                    {openUrl && (
                                      <a
                                        href={openUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        aria-label={`Open ${file.name}`}
                                        title="Open in new tab"
                                        className="px-2.5 py-1.5 rounded-lg bg-[#F3ECE0] hover:bg-[#E7DDD0] border border-[#D5C5AC] text-[#1F130A] text-xs font-semibold inline-flex items-center gap-1"
                                      >
                                        <ExternalLink className="w-3.5 h-3.5" />
                                        <span className="hidden md:inline">Open</span>
                                      </a>
                                    )}

                                    <button
                                      type="button"
                                      onClick={() => setInspectedEntry(file)}
                                      className="px-2.5 py-1.5 rounded-lg bg-[#F3ECE0] hover:bg-[#E7DDD0] border border-[#D5C5AC] text-[#1F130A] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Settings2 className="w-3.5 h-3.5" />
                                      <span className="hidden md:inline">Manage</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => setDeleteTargetEntry(file)}
                                      aria-label={`Delete ${file.name}`}
                                      title="Delete file"
                                      className="p-1.5 rounded-lg bg-[#FDF2F2] hover:bg-[#FCE4E4] border border-[#F2C6C6] text-[#991B1B] cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Incremental Pagination ("Load More") */}
                    {hasMore && (
                      <div className="pt-2 flex justify-center">
                        <button
                          type="button"
                          disabled={loadingMore}
                          onClick={() =>
                            fetchDirectoryContents({ append: true, startOffset: nextOffset })
                          }
                          className="px-5 py-2.5 rounded-lg bg-[#FCF9F3] hover:bg-[#EFE6D5] disabled:opacity-50 border border-[#D5C5AC] text-[#1F130A] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
                        >
                          {loadingMore ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#9A3B16]" />
                              <span>Loading More Objects...</span>
                            </>
                          ) : (
                            <span>Load More Objects</span>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : !bucketsLoading ? (
              <div className="p-8 bg-[#FCF9F3] rounded-xl border border-[#DFD2BD] text-center space-y-2">
                <HardDrive className="w-7 h-7 text-[#9A3B16] mx-auto" />
                <h2 className="font-display text-lg font-medium text-[#1F130A]">
                  Select or Connect a Storage Bucket
                </h2>
                <p className="text-xs sm:text-sm text-[#7E6248] max-w-md mx-auto">
                  Choose an existing Supabase Storage bucket from the sidebar to browse and manage
                  its files.
                </p>
              </div>
            ) : null}
          </div>

          <footer className="max-w-6xl w-full mx-auto mt-10 pt-4 border-t border-[#DFD2BD] flex flex-col sm:flex-row items-center justify-between text-xs text-[#8A6D53] gap-2">
            <span>Imaginiv Editorial CMS &middot; Storage Manager</span>
            <div className="flex items-center gap-2.5">
              <span>
                {activeBucket
                  ? `Bucket: ${activeBucket.id} (${activeBucket.accessMode})`
                  : 'No bucket selected'}
              </span>
              <span aria-hidden="true">&middot;</span>
              <span>Authenticated Session</span>
            </div>
          </footer>
        </main>
      </div>

      {/* Upload Modal */}
      <StorageUploadModal
        isOpen={isUploadModalOpen}
        bucket={activeBucket}
        currentFolder={currentFolder}
        initialFiles={workspaceDroppedFiles}
        onClose={() => {
          setIsUploadModalOpen(false);
          setWorkspaceDroppedFiles([]);
        }}
        onUploadCompleted={({ uploadedCount, targetFolder }) => {
          showToast(
            `Uploaded ${uploadedCount} ${uploadedCount === 1 ? 'file' : 'files'} to ${activeBucket?.id}/${targetFolder || '(root)'}.`,
            'success'
          );
          fetchDirectoryContents({ append: false, startOffset: 0 });
        }}
      />

      {/* File Details, Replace & Move Modal */}
      <StorageFileInspectorModal
        isOpen={Boolean(inspectedEntry)}
        bucket={activeBucket}
        entry={inspectedEntry}
        privatePreviewUrl={
          inspectedEntry ? privateThumbMap[inspectedEntry.fullPath]?.signedUrl || null : null
        }
        onClose={() => setInspectedEntry(null)}
        onRequestDelete={(entry) => {
          setDeleteTargetEntry(entry);
        }}
        onFileReplaced={(entry, token) => {
          setReplacedCacheTokens((prev) => ({ ...prev, [entry.fullPath]: token }));
          setBrokenThumbPaths((prev) => ({ ...prev, [entry.fullPath]: false }));
          showToast(`Replaced "${entry.name}" at ${entry.fullPath}.`, 'success');
          fetchDirectoryContents({ append: false, startOffset: 0 });
        }}
        onFileMoved={(oldPath, newPath) => {
          setInspectedEntry(null);
          showToast(`Moved "${oldPath}" to "${newPath}".`, 'success');
          fetchDirectoryContents({ append: false, startOffset: 0 });
        }}
      />

      {/* Delete Confirmation Modal */}
      <StorageDeleteConfirmModal
        isOpen={Boolean(deleteTargetEntry)}
        bucket={activeBucket}
        entry={deleteTargetEntry}
        onClose={() => setDeleteTargetEntry(null)}
        onDeleted={(deleted) => {
          setDeleteTargetEntry(null);
          if (inspectedEntry?.fullPath === deleted.fullPath) {
            setInspectedEntry(null);
          }
          showToast(`Deleted "${deleted.fullPath}" from "${activeBucket?.id}".`, 'success');
          fetchDirectoryContents({ append: false, startOffset: 0 });
        }}
      />
    </div>
  );
};
