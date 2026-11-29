/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { AlertTriangle, Loader2, Trash2, X } from 'lucide-react';
import { StorageBucketSummary, StorageObjectEntry } from '../../types';
import { storageManagerService } from '../../services/storageManagerService';

export interface StorageDeleteConfirmModalProps {
  isOpen: boolean;
  bucket: StorageBucketSummary | null;
  entry: StorageObjectEntry | null;
  onClose: () => void;
  onDeleted: (deletedEntry: StorageObjectEntry) => void;
}

export const StorageDeleteConfirmModal: React.FC<StorageDeleteConfirmModalProps> = ({
  isOpen,
  bucket,
  entry,
  onClose,
  onDeleted,
}) => {
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setIsDeleting(false);
      setError(null);
    }
  }, [isOpen, entry?.fullPath, bucket?.id]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeleting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isDeleting, onClose]);

  if (!isOpen || !bucket || !entry) return null;

  const handleConfirmDelete = async () => {
    if (isDeleting) return;
    setIsDeleting(true);
    setError(null);

    const res = await storageManagerService.deleteSingleFile({
      bucketId: bucket.id,
      fullPath: entry.fullPath,
    });

    setIsDeleting(false);

    if (!res.ok) {
      setError(res.error || 'Failed to delete file from Supabase Storage.');
      return;
    }

    onDeleted(entry);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1F130A]/60 backdrop-blur-[2px]"
      onClick={() => {
        if (!isDeleting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="storage-delete-modal-title"
        className="w-full max-w-lg bg-[#FCF9F3] border border-[#DFD2BD] rounded-xl shadow-[0_24px_60px_rgba(20,11,5,0.32)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-[#FAF6EE] border-b border-[#DFD2BD] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#FDF2F2] border border-[#F2C6C6] text-[#991B1B] flex items-center justify-center shrink-0">
              <Trash2 className="w-4 h-4" />
            </div>
            <h3
              id="storage-delete-modal-title"
              className="font-display text-base sm:text-lg font-medium text-[#1F130A] truncate"
            >
              Confirm Permanent File Deletion
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            aria-label="Close delete confirmation"
            className="w-8 h-8 rounded-lg border border-[#DFD2BD] bg-white hover:bg-[#F0E7D6] disabled:opacity-50 text-[#593E28] hover:text-[#1F130A] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          <div className="p-3.5 rounded-lg bg-[#FFFBEB] border border-[#F5D589] text-[#78350F] text-xs leading-relaxed flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-[#5C2808] mb-1">
                Deleting this object can break live website images
              </p>
              <p>
                This action permanently removes the file from Supabase Storage and cannot be undone.
                If this URL is referenced by published articles, landing page banners, projects,
                portfolio items, or The Imaginers member profiles, those images will stop loading.
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-[#DFD2BD] bg-white divide-y divide-[#EFE6D5] text-xs">
            <div className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <span className="font-semibold text-[#593E28]">File Name</span>
              <span className="font-mono text-[#1F130A] break-all">{entry.name}</span>
            </div>
            <div className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <span className="font-semibold text-[#593E28]">Bucket</span>
              <span className="font-mono text-[#1F130A] break-all">{bucket.id}</span>
            </div>
            <div className="px-3.5 py-2.5 flex flex-col gap-1">
              <span className="font-semibold text-[#593E28]">Full Storage Path</span>
              <span className="font-mono text-[#1F130A] bg-[#F7F2E8] px-2.5 py-1.5 rounded border border-[#E5D9C5] break-all">
                {entry.fullPath}
              </span>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-[#FDF2F2] border border-[#F2C6C6] text-[#991B1B] text-xs leading-relaxed">
              {error}
            </div>
          )}

          <div className="pt-2 border-t border-[#EAE0CE] flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isDeleting}
              className="px-4 py-2 rounded-lg bg-[#F3ECE0] hover:bg-[#E7DDD0] disabled:opacity-50 border border-[#D5C5AC] text-[#1F130A] text-xs font-semibold cursor-pointer transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className="px-4 py-2 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Deleting...</span>
                </>
              ) : (
                <>
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Permanently</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
