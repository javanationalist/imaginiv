/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Database,
  Eye,
  EyeOff,
  FileText,
  Film,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Save,
  ShieldCheck,
  Subtitles,
  Trash2,
  Upload,
  AlertTriangle,
  ExternalLink,
} from 'lucide-react';
import { PortfolioProjectRecord } from '../../types';
import {
  buildSubtitleTracksForProject,
  clonePortfolioProject,
  formatVideoDuration,
  hasLegacySignedFallback,
  isTemporarySignedUrl,
  portfolioService,
  resolveEffectiveVideoUrl,
} from '../../services/portfolioService';
import { getPortfolioShareUrl } from '../../utils/urlUtils';
import { parseWebVtt, SubtitleCue } from '../../utils/vttUtils';
import { VideoPlayer } from '../portfolio/VideoPlayer';
import { SmartImage } from '../common/SmartImage';

function formatTimestamp(iso?: string): string {
  if (!iso) return 'Not yet recorded';
  try {
    return new Date(iso).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return iso;
  }
}

export const PortfolioManager: React.FC = () => {
  const [projects, setProjects] = useState<PortfolioProjectRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [draft, setDraft] = useState<PortfolioProjectRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingKind, setUploadingKind] = useState<'video' | 'subtitle' | 'poster' | null>(null);
  const [verifyingKind, setVerifyingKind] = useState<'video' | 'subtitle' | null>(null);
  const [tableAvailable, setTableAvailable] = useState(true);
  const [source, setSource] = useState<'supabase' | 'default'>('default');
  const [loadNotice, setLoadNotice] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showVideoPreview, setShowVideoPreview] = useState(false);
  const [subtitlePreviewCues, setSubtitlePreviewCues] = useState<SubtitleCue[] | null>(null);
  const [subtitlePreviewError, setSubtitlePreviewError] = useState<string | null>(null);

  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const subtitleInputRef = useRef<HTMLInputElement | null>(null);
  const posterInputRef = useRef<HTMLInputElement | null>(null);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setLoadNotice(null);
    const res = await portfolioService.getAllProjectsForAdmin();
    setProjects(res.items);
    setTableAvailable(res.tableAvailable);
    setSource(res.source);
    if (res.error) setLoadNotice(res.error);

    if (res.items.length > 0) {
      setSelectedId((prev) => {
        const stillExists = res.items.some((item) => item.id === prev);
        const nextId = stillExists ? prev : res.items[0].id;
        const nextItem = res.items.find((item) => item.id === nextId);
        if (nextItem) {
          setDraft(clonePortfolioProject(nextItem));
        }
        return nextId;
      });
    } else {
      setDraft(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  const handleSelectProject = (project: PortfolioProjectRecord) => {
    setSelectedId(project.id);
    setDraft(clonePortfolioProject(project));
    setFeedback(null);
    setShowVideoPreview(false);
    setSubtitlePreviewCues(null);
    setSubtitlePreviewError(null);
  };

  const updateDraft = <K extends keyof PortfolioProjectRecord>(
    key: K,
    value: PortfolioProjectRecord[K]
  ) => {
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const handleCopyPublicUrl = async (projectHash: string, projectId: string) => {
    const shareUrl = getPortfolioShareUrl(projectHash);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const input = document.createElement('textarea');
        input.value = shareUrl;
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      }
      setCopiedId(projectId);
      setFeedback({ type: 'success', message: `Copied public URL: ${shareUrl}` });
      window.setTimeout(() => setCopiedId((prev) => (prev === projectId ? null : prev)), 2200);
    } catch {
      setFeedback({ type: 'error', message: 'Failed to copy URL to clipboard.' });
    }
  };

  const handleSave = async () => {
    if (!draft) return;
    setSaving(true);
    setFeedback(null);

    const res = await portfolioService.saveProject(draft);
    if (res.success && res.data) {
      const saved = res.data;
      setProjects((prev) =>
        prev
          .map((item) => (item.id === saved.id ? saved : item))
          .sort((a, b) => a.display_order - b.display_order)
      );
      setDraft(clonePortfolioProject(saved));
      setSource('supabase');
      setTableAvailable(true);
      setFeedback({
        type: 'success',
        message: `Saved "${saved.project_name}" to Supabase successfully.`,
      });
    } else {
      setFeedback({
        type: 'error',
        message: res.error || 'Unable to save Portfolio changes.',
      });
    }
    setSaving(false);
  };

  const handleUploadVideo = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !draft) return;

    setUploadingKind('video');
    setFeedback(null);
    const res = await portfolioService.uploadAsset({
      bucket: draft.storage_bucket || 'portfolio',
      folder: 'video',
      file,
      projectId: draft.id,
    });

    if (res.success && res.objectPath && res.publicUrl) {
      // Read real duration from local file metadata before saving
      let detectedDuration: number | null = draft.video_duration_seconds;
      try {
        detectedDuration = await new Promise<number | null>((resolve) => {
          const tempVideo = document.createElement('video');
          const objUrl = URL.createObjectURL(file);
          tempVideo.preload = 'metadata';
          tempVideo.onloadedmetadata = () => {
            const dur = Number.isFinite(tempVideo.duration) && tempVideo.duration > 0 ? tempVideo.duration : null;
            URL.revokeObjectURL(objUrl);
            resolve(dur);
          };
          tempVideo.onerror = () => {
            URL.revokeObjectURL(objUrl);
            resolve(null);
          };
          tempVideo.src = objUrl;
        });
      } catch {
        detectedDuration = null;
      }

      setDraft((prev) =>
        prev
          ? {
              ...prev,
              video_file_label: res.fileName || file.name,
              video_url: res.publicUrl || '',
              storage_object_path: res.objectPath || '',
              video_format: res.format || prev.video_format,
              video_duration_seconds: detectedDuration,
              playback_status: 'unknown',
            }
          : prev
      );
      setFeedback({
        type: 'info',
        message: `Uploaded "${res.fileName}". Verify accessibility and click Save Changes to publish.`,
      });
    } else {
      setFeedback({ type: 'error', message: res.error || 'Video upload failed.' });
    }
    setUploadingKind(null);
  };

  const handleUploadSubtitle = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !draft) return;

    setUploadingKind('subtitle');
    setFeedback(null);
    setSubtitlePreviewError(null);

    try {
      const text = await file.text();
      if (!text.replace(/^\uFEFF/, '').trim().startsWith('WEBVTT')) {
        setFeedback({ type: 'error', message: 'Invalid subtitle file: must begin with a WEBVTT header.' });
        setUploadingKind(null);
        return;
      }
      setSubtitlePreviewCues(parseWebVtt(text));
    } catch {
      setFeedback({ type: 'error', message: 'Could not read subtitle file content.' });
      setUploadingKind(null);
      return;
    }

    const res = await portfolioService.uploadAsset({
      bucket: draft.storage_bucket || 'portfolio',
      folder: 'subtitles',
      file,
      projectId: draft.id,
    });

    if (res.success && res.objectPath && res.publicUrl) {
      const check = await portfolioService.verifyAssetAccessibility(res.publicUrl, 'subtitle');
      setDraft((prev) =>
        prev
          ? {
              ...prev,
              subtitle_file_name: res.fileName || file.name,
              subtitle_storage_path: res.objectPath || null,
              subtitle_url: res.publicUrl || null,
              subtitle_format: 'WebVTT (.vtt)',
              subtitle_status: check.ok ? 'available' : 'error',
            }
          : prev
      );
      setFeedback({
        type: check.ok ? 'info' : 'error',
        message: check.ok
          ? `Uploaded and verified "${res.fileName}". Click Save Changes to persist.`
          : `Uploaded "${res.fileName}", but public verification failed: ${check.detail}`,
      });
    } else {
      setFeedback({ type: 'error', message: res.error || 'Subtitle upload failed.' });
    }
    setUploadingKind(null);
  };

  const handleRemoveSubtitle = async () => {
    if (!draft) return;
    if (draft.subtitle_storage_path) {
      const rm = await portfolioService.removeSubtitleObject(
        draft.storage_bucket || 'portfolio',
        draft.subtitle_storage_path
      );
      if (!rm.success) {
        setFeedback({
          type: 'error',
          message: `Could not delete subtitle file from storage: ${rm.error}. You can still clear the metadata and save.`,
        });
      }
    }
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            subtitle_file_name: null,
            subtitle_storage_path: null,
            subtitle_url: null,
            subtitle_status: 'unavailable',
          }
        : prev
    );
    setSubtitlePreviewCues(null);
    setSubtitlePreviewError(null);
    setFeedback({ type: 'info', message: 'Subtitle detached. Click Save Changes to update the database.' });
  };

  const handleUploadPoster = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !draft) return;

    setUploadingKind('poster');
    setFeedback(null);
    const res = await portfolioService.uploadAsset({
      bucket: draft.storage_bucket || 'portfolio',
      folder: 'posters',
      file,
      projectId: draft.id,
    });

    if (res.success && res.objectPath && res.publicUrl) {
      setDraft((prev) =>
        prev
          ? {
              ...prev,
              poster_url: res.publicUrl || null,
              poster_storage_path: res.objectPath || null,
            }
          : prev
      );
      setFeedback({
        type: 'info',
        message: `Uploaded poster image "${res.fileName}". Click Save Changes to persist.`,
      });
    } else {
      setFeedback({ type: 'error', message: res.error || 'Poster upload failed.' });
    }
    setUploadingKind(null);
  };

  const handleVerifyVideo = async () => {
    if (!draft) return;
    const effectiveUrl = resolveEffectiveVideoUrl(draft);
    setVerifyingKind('video');
    updateDraft('playback_status', 'checking');

    const res = await portfolioService.verifyAssetAccessibility(effectiveUrl, 'video');
    updateDraft('playback_status', res.ok ? 'playable' : 'unavailable');
    setFeedback({
      type: res.ok ? 'success' : 'error',
      message: res.detail,
    });
    setVerifyingKind(null);
  };

  const handleVerifyAndPreviewSubtitle = async () => {
    if (!draft || !draft.subtitle_url) return;
    setVerifyingKind('subtitle');
    setSubtitlePreviewError(null);
    updateDraft('subtitle_status', 'checking');

    const res = await portfolioService.verifyAssetAccessibility(draft.subtitle_url, 'subtitle');
    if (res.ok && res.text) {
      const cues = parseWebVtt(res.text);
      setSubtitlePreviewCues(cues);
      updateDraft('subtitle_status', 'available');
      setFeedback({
        type: 'success',
        message: `${res.detail} Found ${cues.length} timed cue${cues.length === 1 ? '' : 's'}.`,
      });
    } else {
      setSubtitlePreviewCues(null);
      setSubtitlePreviewError(res.detail);
      updateDraft('subtitle_status', 'error');
      setFeedback({ type: 'error', message: res.detail });
    }
    setVerifyingKind(null);
  };

  const handleDurationFromPlayer = useCallback((durationSeconds: number) => {
    setDraft((prev) => {
      if (!prev || !Number.isFinite(durationSeconds) || durationSeconds <= 0) return prev;
      return {
        ...prev,
        video_duration_seconds: Number(durationSeconds.toFixed(2)),
        playback_status: 'playable',
      };
    });
  }, []);

  const effectiveVideoUrl = useMemo(
    () => (draft ? resolveEffectiveVideoUrl(draft) : ''),
    [draft]
  );

  const previewTracks = useMemo(
    () => (draft ? buildSubtitleTracksForProject(draft) : []),
    [draft]
  );

  if (loading) {
    return (
      <div className="py-16 text-center space-y-3">
        <Loader2 className="w-7 h-7 animate-spin text-[#7A3216] mx-auto" />
        <p className="text-sm font-semibold text-[#5C3210]">Loading Portfolio projects…</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Hidden file inputs */}
      <input
        ref={videoInputRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v"
        onChange={handleUploadVideo}
        className="sr-only"
      />
      <input
        ref={subtitleInputRef}
        type="file"
        accept=".vtt,text/vtt"
        onChange={handleUploadSubtitle}
        className="sr-only"
      />
      <input
        ref={posterInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        onChange={handleUploadPoster}
        className="sr-only"
      />

      {/* Top Header Strip */}
      <div className="p-4 bg-[#FFF8EC] rounded-xl border border-[#D6BC90] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg text-[#381E0A] leading-tight">
            Portfolio Projects &amp; Video Management
          </h2>
          <p className="text-xs text-[#6B5645] mt-1">
            Centralized metadata for public <span className="font-mono">/portfolio</span> projects, videos, posters, and WebVTT subtitles.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-mono font-semibold ${
              source === 'supabase'
                ? 'bg-[#E8F8F0] border-[#B3E7CB] text-[#166E38]'
                : 'bg-[#FFF3DC] border-[#E0C38A] text-[#7A3216]'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            <span>{source === 'supabase' ? 'LIVE SUPABASE' : 'DEFAULT SEED'}</span>
          </span>

          <button
            type="button"
            onClick={() => void loadProjects()}
            className="px-3 py-1.5 rounded-lg border border-[#CBB38B] bg-[#FFFDF7] hover:bg-[#F3E2BD] text-xs font-semibold text-[#381E0A] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Migration / Load Notice */}
      {loadNotice && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-[#FFF3DC] border border-[#D9A84E] text-xs text-[#5C3210] flex items-start gap-2.5"
        >
          <AlertTriangle className="w-4 h-4 text-[#A34A1A] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-[#381E0A]">
              {!tableAvailable ? 'Supabase Migration Required' : 'Read Notice'}
            </p>
            <p className="leading-relaxed">{loadNotice}</p>
          </div>
        </div>
      )}

      {/* Save / Action Feedback */}
      {feedback && (
        <div
          role="status"
          className={`p-3.5 rounded-xl border text-xs font-medium flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-[#E8F8F0] border-[#9AD8B4] text-[#166E38]'
              : feedback.type === 'error'
                ? 'bg-[#FDF2F0] border-[#F2C0C0] text-[#9C2A2A]'
                : 'bg-[#FFF8EC] border-[#D6BC90] text-[#5C3210]'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : feedback.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          ) : (
            <ShieldCheck className="w-4 h-4 shrink-0" />
          )}
          <span className="break-words">{feedback.message}</span>
        </div>
      )}

      {/* Project List + Detail Editor */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: All Existing Portfolio Projects */}
        <div className="xl:col-span-4 space-y-3">
          <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#7C471E] px-1">
            Existing Projects ({projects.length})
          </div>

          {projects.map((project) => {
            const isSelected = project.id === selectedId;
            return (
              <div
                key={project.id}
                className={`rounded-xl border p-3.5 transition-colors ${
                  isSelected
                    ? 'bg-[#FFFDF7] border-[#4A2408] shadow-[0_2px_0_#4A2408]'
                    : 'bg-[#FAF2DF] border-[#D6BC90] hover:bg-[#FFF8EC]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-14 h-14 rounded-lg bg-[#EBE0CB] border border-[#D6BC90] overflow-hidden shrink-0 flex items-center justify-center">
                    {project.poster_url ? (
                      <SmartImage
                        src={project.poster_url}
                        alt={project.project_name}
                        errorVariant="compact"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Film className="w-5 h-5 text-[#7C471E]" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-sm text-[#381E0A] leading-snug truncate">
                        {project.project_name}
                      </h3>
                      <span
                        className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                          project.is_visible
                            ? 'bg-[#E8F8F0] text-[#166E38]'
                            : 'bg-[#EFE6D5] text-[#6B5645]'
                        }`}
                      >
                        {project.is_visible ? 'VISIBLE' : 'HIDDEN'}
                      </span>
                    </div>

                    <p className="text-[11px] font-mono text-[#7C471E] truncate mt-0.5">
                      #{project.url_hash}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#6B5645]">
                      <span>{project.video_format || 'MP4'}</span>
                      <span>·</span>
                      <span>{formatVideoDuration(project.video_duration_seconds)}</span>
                      <span>·</span>
                      <span>Sub: {project.subtitle_status}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-3 pt-2.5 border-t border-[#D6BC90]/70 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyPublicUrl(project.url_hash, project.id)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#7A3216] hover:text-[#381E0A] cursor-pointer"
                  >
                    {copiedId === project.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#166E38]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Public URL</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectProject(project)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                      isSelected
                        ? 'bg-[#4A3222] text-[#FBF6EA]'
                        : 'bg-[#FFFDF7] border border-[#CBB38B] text-[#381E0A] hover:bg-[#F3E2BD]'
                    }`}
                  >
                    {isSelected ? 'Editing' : 'Manage'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right: Detailed Metadata & Asset Management Panel */}
        {draft && (
          <div className="xl:col-span-8 rounded-xl bg-[#FFFDF7] border border-[#D6BC90] p-4 sm:p-6 space-y-6">
            {/* Header + Primary Actions */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#E5D7BF]">
              <div>
                <h3 className="font-display text-xl text-[#381E0A]">{draft.project_name}</h3>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-[#6B5645]">
                  <span>ID: {draft.id}</span>
                  <span>·</span>
                  <span>Order: {draft.display_order}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href={getPortfolioShareUrl(draft.url_hash)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 rounded-lg border border-[#CBB38B] bg-[#FAF2DF] hover:bg-[#F3E2BD] text-xs font-semibold text-[#381E0A] inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open Page</span>
                </a>

                <button
                  type="button"
                  onClick={() => void handleCopyPublicUrl(draft.url_hash, draft.id)}
                  className="px-3 py-2 rounded-lg border border-[#CBB38B] bg-[#FAF2DF] hover:bg-[#F3E2BD] text-xs font-semibold text-[#381E0A] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy URL</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleSave()}
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#2E5F36] hover:bg-[#234A2A] disabled:opacity-60 text-xs font-semibold text-[#FBF6EA] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>{saving ? 'Saving…' : 'Save Changes'}</span>
                </button>
              </div>
            </div>

            {/* Section 1: Project Identity & Visibility */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-display text-sm text-[#4A2408] flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-[#7A3216]" />
                  <span>Project Identity &amp; Publication</span>
                </h4>

                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.is_visible}
                  onClick={() => updateDraft('is_visible', !draft.is_visible)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border cursor-pointer ${
                    draft.is_visible
                      ? 'bg-[#E8F8F0] border-[#9AD8B4] text-[#166E38]'
                      : 'bg-[#EFE6D5] border-[#CBB38B] text-[#6B5645]'
                  }`}
                >
                  {draft.is_visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>{draft.is_visible ? 'Published (Visible)' : 'Hidden'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#5C3210]">Project Name</span>
                  <input
                    type="text"
                    value={draft.project_name}
                    onChange={(e) => updateDraft('project_name', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#CBB38B] bg-white text-sm text-[#2B1D13] focus:outline-none focus:ring-2 focus:ring-[#2E5F36]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#5C3210]">Section Name</span>
                  <input
                    type="text"
                    value={draft.section_name}
                    onChange={(e) => updateDraft('section_name', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#CBB38B] bg-white text-sm text-[#2B1D13] focus:outline-none focus:ring-2 focus:ring-[#2E5F36]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#5C3210]">Project Identifier (locked)</span>
                  <input
                    type="text"
                    value={draft.id}
                    readOnly
                    className="w-full px-3 py-2 rounded-lg border border-[#E5D7BF] bg-[#FAF2DF] text-xs font-mono text-[#6B5645]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#5C3210]">URL Hash</span>
                  <input
                    type="text"
                    value={draft.url_hash}
                    onChange={(e) => updateDraft('url_hash', e.target.value.replace(/^#+/, ''))}
                    className="w-full px-3 py-2 rounded-lg border border-[#CBB38B] bg-white text-xs font-mono text-[#2B1D13] focus:outline-none focus:ring-2 focus:ring-[#2E5F36]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#5C3210]">Display Order</span>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={draft.display_order}
                    onChange={(e) => updateDraft('display_order', Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-lg border border-[#CBB38B] bg-white text-sm font-mono text-[#2B1D13] focus:outline-none focus:ring-2 focus:ring-[#2E5F36]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#5C3210]">Aspect Ratio Label</span>
                  <input
                    type="text"
                    value={draft.aspect_label}
                    onChange={(e) => updateDraft('aspect_label', e.target.value)}
                    placeholder="e.g. Portrait 9:16"
                    className="w-full px-3 py-2 rounded-lg border border-[#CBB38B] bg-white text-sm text-[#2B1D13] focus:outline-none focus:ring-2 focus:ring-[#2E5F36]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#5C3210]">Expected Frame Ratio</span>
                  <input
                    type="text"
                    value={draft.expected_ratio}
                    onChange={(e) => updateDraft('expected_ratio', e.target.value)}
                    placeholder="e.g. 9 / 16 or 16 / 9"
                    className="w-full px-3 py-2 rounded-lg border border-[#CBB38B] bg-white text-xs font-mono text-[#2B1D13] focus:outline-none focus:ring-2 focus:ring-[#2E5F36]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#5C3210]">Concept Link Path</span>
                  <input
                    type="text"
                    value={draft.concept_link}
                    onChange={(e) => updateDraft('concept_link', e.target.value)}
                    placeholder="/project#concept-01"
                    className="w-full px-3 py-2 rounded-lg border border-[#CBB38B] bg-white text-xs font-mono text-[#2B1D13] focus:outline-none focus:ring-2 focus:ring-[#2E5F36]"
                  />
                </label>

                <label className="sm:col-span-2 block space-y-1">
                  <span className="text-[11px] font-bold text-[#5C3210]">Layout Variant</span>
                  <select
                    value={draft.layout_variant}
                    onChange={(e) =>
                      updateDraft(
                        'layout_variant',
                        e.target.value === 'video-first' ? 'video-first' : 'text-first'
                      )
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#CBB38B] bg-white text-sm text-[#2B1D13] focus:outline-none focus:ring-2 focus:ring-[#2E5F36]"
                  >
                    <option value="text-first">Text first, then video</option>
                    <option value="video-first">Video first, then text</option>
                  </select>
                </label>

                <label className="sm:col-span-2 block space-y-1">
                  <span className="text-[11px] font-bold text-[#5C3210]">Project Description</span>
                  <textarea
                    rows={3}
                    value={draft.description}
                    onChange={(e) => updateDraft('description', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#CBB38B] bg-white text-sm text-[#2B1D13] focus:outline-none focus:ring-2 focus:ring-[#2E5F36]"
                  />
                </label>
              </div>
            </div>

            {/* Section 2: Video Source & Storage Metadata */}
            <div className="pt-5 border-t border-[#E5D7BF] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-display text-sm text-[#4A2408] flex items-center gap-1.5">
                  <Film className="w-4 h-4 text-[#7A3216]" />
                  <span>Video File &amp; Storage Reference</span>
                </h4>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => videoInputRef.current?.click()}
                    disabled={uploadingKind === 'video'}
                    className="px-3 py-1.5 rounded-lg border border-[#CBB38B] bg-[#FAF2DF] hover:bg-[#F3E2BD] text-xs font-semibold text-[#381E0A] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {uploadingKind === 'video' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>Replace Video File</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleVerifyVideo()}
                    disabled={verifyingKind === 'video'}
                    className="px-3 py-1.5 rounded-lg border border-[#CBB38B] bg-white hover:bg-[#FAF2DF] text-xs font-semibold text-[#381E0A] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {verifyingKind === 'video' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ShieldCheck className="w-3.5 h-3.5 text-[#2E5F36]" />
                    )}
                    <span>Verify Playback</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowVideoPreview((prev) => !prev)}
                    className="px-3 py-1.5 rounded-lg bg-[#4A3222] hover:bg-[#381E0A] text-xs font-semibold text-[#FBF6EA] cursor-pointer"
                  >
                    {showVideoPreview ? 'Hide Preview' : 'Preview Video'}
                  </button>
                </div>
              </div>

              {!draft.video_url && hasLegacySignedFallback(draft.id) && (
                <p className="text-[11px] text-[#5C3210] bg-[#FFF3DC] border border-[#E0C38A] rounded-lg px-3 py-2">
                  This project currently plays using its preserved legacy fallback URL so playback stays uninterrupted. Temporary signed tokens are never saved as permanent references—enter or upload a permanent public URL when ready.
                </p>
              )}

              {draft.video_url && isTemporarySignedUrl(draft.video_url) && (
                <p className="text-[11px] text-[#9C2A2A] bg-[#FDF2F0] border border-[#F2C0C0] rounded-lg px-3 py-2">
                  Warning: temporary signed URLs cannot be saved as permanent references. Replace with a permanent public URL or upload a file to a public bucket.
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#5C3210]">Video File</span>
                  <input
                    type="text"
                    value={draft.video_file_label}
                    onChange={(e) => updateDraft('video_file_label', e.target.value)}
                    placeholder="e.g. output 002.mp4"
                    className="w-full px-3 py-2 rounded-lg border border-[#CBB38B] bg-white text-xs font-mono text-[#2B1D13]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#5C3210]">Video Format</span>
                  <input
                    type="text"
                    value={draft.video_format}
                    onChange={(e) => updateDraft('video_format', e.target.value)}
                    placeholder="MP4"
                    className="w-full px-3 py-2 rounded-lg border border-[#CBB38B] bg-white text-xs font-mono text-[#2B1D13]"
                  />
                </label>

                <label className="sm:col-span-2 block space-y-1">
                  <span className="text-[11px] font-bold text-[#5C3210]">Video Source URL (permanent public URL)</span>
                  <input
                    type="url"
                    value={draft.video_url}
                    onChange={(e) => updateDraft('video_url', e.target.value)}
                    placeholder="https://yjrdbggomigcotijziqf.supabase.co/storage/v1/object/public/portfolio/video/..."
                    className="w-full px-3 py-2 rounded-lg border border-[#CBB38B] bg-white text-xs font-mono text-[#2B1D13]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#5C3210]">Storage Bucket</span>
                  <input
                    type="text"
                    value={draft.storage_bucket}
                    onChange={(e) => updateDraft('storage_bucket', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#CBB38B] bg-white text-xs font-mono text-[#2B1D13]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#5C3210]">Storage Object Path</span>
                  <input
                    type="text"
                    value={draft.storage_object_path}
                    onChange={(e) => updateDraft('storage_object_path', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#CBB38B] bg-white text-xs font-mono text-[#2B1D13]"
                  />
                </label>

                <div className="p-3 rounded-lg bg-[#FAF2DF] border border-[#E5D7BF]">
                  <span className="block text-[10px] font-mono uppercase tracking-wider text-[#7C471E]">
                    Video Duration (from metadata)
                  </span>
                  <span className="text-sm font-mono font-semibold text-[#2B1D13] mt-0.5 block">
                    {formatVideoDuration(draft.video_duration_seconds)}
                  </span>
                </div>

                <div className="p-3 rounded-lg bg-[#FAF2DF] border border-[#E5D7BF]">
                  <span className="block text-[10px] font-mono uppercase tracking-wider text-[#7C471E]">
                    Video Playback Status
                  </span>
                  <span className="text-sm font-mono font-semibold capitalize text-[#2B1D13] mt-0.5 block">
                    {draft.playback_status}
                  </span>
                </div>
              </div>

              {showVideoPreview && effectiveVideoUrl && (
                <div className="pt-2">
                  <div className="rounded-xl bg-[#F4ECDD] border border-[#D6BC90] p-4">
                    <VideoPlayer
                      src={effectiveVideoUrl}
                      title={draft.project_name}
                      expectedRatio={draft.expected_ratio}
                      projectHash={draft.url_hash}
                      posterUrl={draft.poster_url || undefined}
                      subtitleTracks={previewTracks}
                      onDurationResolved={handleDurationFromPlayer}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Section 3: Subtitles (.vtt) */}
            <div className="pt-5 border-t border-[#E5D7BF] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-display text-sm text-[#4A2408] flex items-center gap-1.5">
                  <Subtitles className="w-4 h-4 text-[#7A3216]" />
                  <span>Subtitle File &amp; WebVTT Management</span>
                </h4>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => subtitleInputRef.current?.click()}
                    disabled={uploadingKind === 'subtitle'}
                    className="px-3 py-1.5 rounded-lg border border-[#CBB38B] bg-[#FAF2DF] hover:bg-[#F3E2BD] text-xs font-semibold text-[#381E0A] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {uploadingKind === 'subtitle' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>{draft.subtitle_url ? 'Replace .vtt' : 'Upload .vtt'}</span>
                  </button>

                  {draft.subtitle_url && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleVerifyAndPreviewSubtitle()}
                        disabled={verifyingKind === 'subtitle'}
                        className="px-3 py-1.5 rounded-lg border border-[#CBB38B] bg-white hover:bg-[#FAF2DF] text-xs font-semibold text-[#381E0A] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {verifyingKind === 'subtitle' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <ShieldCheck className="w-3.5 h-3.5 text-[#2E5F36]" />
                        )}
                        <span>Verify &amp; Preview</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleRemoveSubtitle()}
                        className="px-3 py-1.5 rounded-lg border border-[#F2C0C0] bg-[#FDF2F0] hover:bg-[#FAE2E2] text-xs font-semibold text-[#9C2A2A] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="p-3 rounded-lg bg-[#FAF2DF] border border-[#E5D7BF] sm:col-span-2">
                  <span className="block text-[10px] font-mono uppercase tracking-wider text-[#7C471E]">
                    Subtitle File
                  </span>
                  <span className="text-xs font-mono font-semibold text-[#2B1D13] mt-0.5 block break-all">
                    {draft.subtitle_file_name || 'No subtitle file attached'}
                  </span>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#5C3210]">Language</span>
                  <input
                    type="text"
                    value={draft.subtitle_language}
                    onChange={(e) => updateDraft('subtitle_language', e.target.value)}
                    placeholder="en"
                    className="w-full px-3 py-2 rounded-lg border border-[#CBB38B] bg-white text-xs font-mono text-[#2B1D13]"
                  />
                </label>

                <div className="p-3 rounded-lg bg-[#FAF2DF] border border-[#E5D7BF]">
                  <span className="block text-[10px] font-mono uppercase tracking-wider text-[#7C471E]">
                    Format / Status
                  </span>
                  <span className="text-xs font-mono font-semibold text-[#2B1D13] mt-0.5 block capitalize">
                    {draft.subtitle_format} · {draft.subtitle_status}
                  </span>
                </div>
              </div>

              {subtitlePreviewError && (
                <p className="text-xs text-[#9C2A2A] bg-[#FDF2F0] border border-[#F2C0C0] rounded-lg px-3 py-2">
                  {subtitlePreviewError}
                </p>
              )}

              {subtitlePreviewCues && (
                <div className="rounded-lg bg-[#FAF2DF] border border-[#E5D7BF] p-3 space-y-2 max-h-48 overflow-y-auto">
                  <p className="text-[11px] font-mono font-semibold text-[#5C3210]">
                    Subtitle Preview ({subtitlePreviewCues.length} cues)
                  </p>
                  {subtitlePreviewCues.length === 0 ? (
                    <p className="text-xs text-[#6B5645]">Valid WebVTT header, but no timed cues found.</p>
                  ) : (
                    subtitlePreviewCues.slice(0, 8).map((cue) => (
                      <div key={cue.id} className="text-xs border-t border-[#E5D7BF] pt-1.5 flex gap-2">
                        <span className="font-mono text-[#7A3216] shrink-0">
                          {cue.start.toFixed(1)}s–{cue.end.toFixed(1)}s
                        </span>
                        <span className="text-[#2B1D13]">{cue.text}</span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Section 4: Poster Image & Timestamps */}
            <div className="pt-5 border-t border-[#E5D7BF] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-display text-sm text-[#4A2408] flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-[#7A3216]" />
                  <span>Poster / Thumbnail Image &amp; Audit Timestamps</span>
                </h4>

                <button
                  type="button"
                  onClick={() => posterInputRef.current?.click()}
                  disabled={uploadingKind === 'poster'}
                  className="px-3 py-1.5 rounded-lg border border-[#CBB38B] bg-[#FAF2DF] hover:bg-[#F3E2BD] text-xs font-semibold text-[#381E0A] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {uploadingKind === 'poster' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>Upload Poster</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
                <div className="sm:col-span-4 aspect-video rounded-lg bg-[#EBE0CB] border border-[#D6BC90] overflow-hidden flex items-center justify-center">
                  {draft.poster_url ? (
                    <SmartImage
                      src={draft.poster_url}
                      alt={`${draft.project_name} poster`}
                      allowRetry
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-[11px] font-body text-[#6B5645]">No poster set</span>
                  )}
                </div>

                <div className="sm:col-span-8 space-y-3">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-[#5C3210]">Poster Image URL</span>
                    <input
                      type="url"
                      value={draft.poster_url || ''}
                      onChange={(e) => updateDraft('poster_url', e.target.value || null)}
                      placeholder="https://..."
                      className="w-full px-3 py-2 rounded-lg border border-[#CBB38B] bg-white text-xs font-mono text-[#2B1D13]"
                    />
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                    <div className="p-2.5 rounded-lg bg-[#FAF2DF] border border-[#E5D7BF]">
                      <span className="block font-mono uppercase tracking-wider text-[#7C471E]">Created</span>
                      <span className="font-semibold text-[#2B1D13] mt-0.5 block">
                        {formatTimestamp(draft.created_at)}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-[#FAF2DF] border border-[#E5D7BF]">
                      <span className="block font-mono uppercase tracking-wider text-[#7C471E]">Last Updated</span>
                      <span className="font-semibold text-[#2B1D13] mt-0.5 block">
                        {formatTimestamp(draft.updated_at)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
