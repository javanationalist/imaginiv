/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Edit3,
  Eye,
  HeartHandshake,
  Info,
  Loader2,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_SOCIAL_IMPACT_CONTENT,
  HONESTY_REMINDER_TEXT,
  LOCKED_PROPOSED_LABEL,
  SOCIAL_IMPACT_LIMITS,
  cloneSocialImpactContent,
  validateAndSanitizeSocialImpact,
} from '../../data/socialImpactDefault';
import { socialImpactService } from '../../services/socialImpactService';
import { SocialImpactContent } from '../../types';
import { Modal } from '../common/Modal';
import { SocialImpactArticle } from '../socialImpact/SocialImpactArticle';

type SectionKey =
  | 'header'
  | 'glance'
  | 'commitment'
  | 'program'
  | 'objectives'
  | 'activities'
  | 'impact'
  | 'sdgs'
  | 'sustainability';

const SECTION_TABS: { id: SectionKey; label: string }[] = [
  { id: 'header', label: 'Header' },
  { id: 'glance', label: 'At a glance' },
  { id: 'commitment', label: 'Commitment' },
  { id: 'program', label: 'Program' },
  { id: 'objectives', label: 'Objectives' },
  { id: 'activities', label: 'Activities' },
  { id: 'impact', label: 'Impact' },
  { id: 'sdgs', label: 'SDGs' },
  { id: 'sustainability', label: 'Sustainability' },
];

export interface SocialImpactManagerProps {
  onDirtyChange?: (dirty: boolean) => void;
}

const getSectionFromFieldKey = (fieldKey: string): SectionKey => {
  const prefix = fieldKey.split('.')[0] as SectionKey;
  if (SECTION_TABS.some((tab) => tab.id === prefix)) {
    return prefix;
  }
  return 'header';
};

const createItemId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export const SocialImpactManager: React.FC<SocialImpactManagerProps> = ({
  onDirtyChange,
}) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [activeSection, setActiveSection] = useState<SectionKey>('header');

  const [savedBaseline, setSavedBaseline] = useState<SocialImpactContent>(() =>
    cloneSocialImpactContent(DEFAULT_SOCIAL_IMPACT_CONTENT)
  );
  const [draft, setDraft] = useState<SocialImpactContent>(() =>
    cloneSocialImpactContent(DEFAULT_SOCIAL_IMPACT_CONTENT)
  );
  const [dataSource, setDataSource] = useState<'supabase' | 'default'>('default');
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);

  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const editorRootRef = useRef<HTMLDivElement | null>(null);

  const isDirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(savedBaseline),
    [draft, savedBaseline]
  );

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    return () => {
      onDirtyChange?.(false);
    };
  }, [onDirtyChange]);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!isDirty) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      setLoading(true);
      const res = await socialImpactService.getContent();
      if (!isMounted) return;
      const cloned = cloneSocialImpactContent(res.content);
      setSavedBaseline(cloneSocialImpactContent(cloned));
      setDraft(cloned);
      setDataSource(res.source);
      setLastUpdatedAt(res.updatedAt || null);
      setLoading(false);
    };
    load();
    return () => {
      isMounted = false;
    };
  }, []);

  const sectionErrorCounts = useMemo(() => {
    const counts: Record<SectionKey, number> = {
      header: 0,
      glance: 0,
      commitment: 0,
      program: 0,
      objectives: 0,
      activities: 0,
      impact: 0,
      sdgs: 0,
      sustainability: 0,
    };
    for (const key of Object.keys(validationErrors)) {
      const sec = getSectionFromFieldKey(key);
      counts[sec] += 1;
    }
    return counts;
  }, [validationErrors]);

  const clearFieldError = (fieldKey: string) => {
    if (!validationErrors[fieldKey]) return;
    setValidationErrors((prev) => {
      const next = { ...prev };
      delete next[fieldKey];
      return next;
    });
  };

  const focusFieldByKey = (fieldKey: string) => {
    const targetSection = getSectionFromFieldKey(fieldKey);
    setMode('edit');
    setActiveSection(targetSection);

    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        const container = editorRootRef.current || document;
        const escapedKey = fieldKey.replace(/"/g, '\\"');
        const el = container.querySelector<HTMLElement>(
          `[data-field-key="${escapedKey}"]`
        );
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el.focus();
        }
      }, 40);
    });
  };

  const handleSave = async () => {
    setFeedback(null);
    setConfirmDeleteKey(null);

    const check = validateAndSanitizeSocialImpact(draft);
    if (!check.valid) {
      setValidationErrors(check.errors);
      const firstMsg = check.firstErrorKey
        ? check.errors[check.firstErrorKey]
        : 'Please fix the highlighted fields before saving.';
      setFeedback({
        type: 'error',
        text: firstMsg,
      });
      if (check.firstErrorKey) {
        focusFieldByKey(check.firstErrorKey);
      }
      return;
    }

    setValidationErrors({});
    setSaving(true);
    const result = await socialImpactService.saveContent(check.sanitized);
    setSaving(false);

    if (!result.success || !result.data) {
      setFeedback({
        type: 'error',
        text:
          result.error ||
          'Unable to save Social Impact changes. Your edits remain in the form so you can try again.',
      });
      return;
    }

    const savedCopy = cloneSocialImpactContent(result.data);
    setSavedBaseline(cloneSocialImpactContent(savedCopy));
    setDraft(savedCopy);
    setDataSource('supabase');
    setLastUpdatedAt(result.updatedAt || new Date().toISOString());
    setFeedback({
      type: 'success',
      text: 'Social Impact page updated and published to visitors.',
    });
  };

  const handleConfirmResetToDefault = () => {
    setResetModalOpen(false);
    setConfirmDeleteKey(null);
    setValidationErrors({});
    setDraft(cloneSocialImpactContent(DEFAULT_SOCIAL_IMPACT_CONTENT));
    setFeedback({
      type: 'info',
      text: 'Default proposal restored in the editor. Review and click Save to publish it.',
    });
  };

  const moveArrayItem = <T,>(items: T[], index: number, direction: -1 | 1): T[] => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= items.length) return items;
    const copy = [...items];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIndex, 0, moved);
    return copy;
  };

  const renderFieldHeader = (
    id: string,
    label: string,
    value: string,
    maxLength: number,
    required = true
  ) => (
    <div className="flex items-center justify-between gap-2 mb-1.5">
      <label htmlFor={id} className="block text-xs sm:text-sm font-bold text-[#381E0A]">
        {label}
        {required && <span className="text-[#A34A1A] ml-1">*</span>}
      </label>
      <span
        className={`text-[11px] font-mono ${
          value.length > maxLength ? 'text-red-700 font-bold' : 'text-[#7C471E]'
        }`}
      >
        {value.length} / {maxLength}
      </span>
    </div>
  );

  const renderSingleInput = (
    fieldKey: string,
    label: string,
    value: string,
    onChange: (next: string) => void,
    maxLength: number = SOCIAL_IMPACT_LIMITS.singleLine
  ) => {
    const inputId = `si-field-${fieldKey}`;
    const errorId = `si-err-${fieldKey}`;
    const errorMsg = validationErrors[fieldKey];

    return (
      <div>
        {renderFieldHeader(inputId, label, value, maxLength)}
        <input
          id={inputId}
          type="text"
          data-field-key={fieldKey}
          value={value}
          maxLength={maxLength}
          aria-invalid={Boolean(errorMsg)}
          aria-describedby={errorMsg ? errorId : undefined}
          onChange={(e) => {
            onChange(e.target.value);
            clearFieldError(fieldKey);
          }}
          className={`w-full bg-[#FFFDF7] text-[#2B1D13] text-sm font-medium px-3.5 py-2.5 rounded-lg border transition-colors focus:outline-none focus:ring-2 focus:ring-[#4A3222] ${
            errorMsg ? 'border-red-600 bg-red-50/40' : 'border-[#CBB38B]'
          }`}
        />
        {errorMsg && (
          <p id={errorId} className="mt-1 text-xs font-semibold text-red-700" role="alert">
            {errorMsg}
          </p>
        )}
      </div>
    );
  };

  const renderTextArea = (
    fieldKey: string,
    label: string,
    value: string,
    onChange: (next: string) => void,
    rows = 4,
    maxLength: number = SOCIAL_IMPACT_LIMITS.multiLine
  ) => {
    const inputId = `si-field-${fieldKey}`;
    const errorId = `si-err-${fieldKey}`;
    const errorMsg = validationErrors[fieldKey];

    return (
      <div>
        {renderFieldHeader(inputId, label, value, maxLength)}
        <textarea
          id={inputId}
          rows={rows}
          data-field-key={fieldKey}
          value={value}
          maxLength={maxLength}
          aria-invalid={Boolean(errorMsg)}
          aria-describedby={errorMsg ? errorId : undefined}
          onChange={(e) => {
            onChange(e.target.value);
            clearFieldError(fieldKey);
          }}
          className={`w-full bg-[#FFFDF7] text-[#2B1D13] text-sm font-medium px-3.5 py-2.5 rounded-lg border transition-colors leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#4A3222] ${
            errorMsg ? 'border-red-600 bg-red-50/40' : 'border-[#CBB38B]'
          }`}
        />
        {errorMsg && (
          <p id={errorId} className="mt-1 text-xs font-semibold text-red-700" role="alert">
            {errorMsg}
          </p>
        )}
      </div>
    );
  };

  const renderInlineHonestyReminder = (contextText: string) => (
    <div className="p-3 rounded-lg bg-[#FFF8EC] border border-[#D6BC90] flex items-start gap-2.5 text-xs sm:text-sm text-[#5C3210]">
      <Info className="w-4 h-4 text-[#A34A1A] shrink-0 mt-0.5" aria-hidden="true" />
      <div>
        <p className="font-bold text-[#381E0A]">{HONESTY_REMINDER_TEXT}</p>
        <p className="mt-0.5 text-xs text-[#6B5645]">{contextText}</p>
      </div>
    </div>
  );

  const renderSimpleTextListEditor = (
    sectionPrefix: 'program.problems' | 'objectives.objectives' | 'sustainability.items',
    title: string,
    items: { id: string; text: string }[],
    onUpdateItems: (next: { id: string; text: string }[]) => void,
    addLabel: string
  ) => (
    <div className="space-y-3 pt-2 border-t border-[#E6D5B8]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs sm:text-sm font-bold text-[#381E0A]">
          {title} ({items.length})
        </span>
        <button
          type="button"
          onClick={() => {
            const newItem = { id: createItemId(sectionPrefix.replace('.', '-')), text: '' };
            onUpdateItems([...items, newItem]);
            clearFieldError(sectionPrefix);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FBF6EA] border border-[#CBB38B] hover:bg-[#EBE0CB] text-xs font-bold text-[#381E0A] transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{addLabel}</span>
        </button>
      </div>

      <div className="space-y-3">
        {items.map((item, idx) => {
          const fieldKey = `${sectionPrefix}.${item.id}.text`;
          const inputId = `si-field-${fieldKey}`;
          const errorId = `si-err-${fieldKey}`;
          const errorMsg = validationErrors[fieldKey];
          const deleteToken = `${sectionPrefix}:${item.id}`;
          const isConfirmingDelete = confirmDeleteKey === deleteToken;

          return (
            <div
              key={item.id}
              className="p-3.5 rounded-lg bg-[#FAF2DF] border border-[#D6BC90] space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor={inputId} className="text-xs font-bold text-[#5C3210]">
                  Item {idx + 1}
                </label>

                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-mono text-[#7C471E] mr-1">
                    {item.text.length} / {SOCIAL_IMPACT_LIMITS.listItem}
                  </span>

                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => onUpdateItems(moveArrayItem(items, idx, -1))}
                    aria-label={`Move item ${idx + 1} up`}
                    className="p-1.5 rounded border border-[#CBB38B] bg-[#FFFDF7] text-[#381E0A] hover:bg-[#EBE0CB] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    disabled={idx === items.length - 1}
                    onClick={() => onUpdateItems(moveArrayItem(items, idx, 1))}
                    aria-label={`Move item ${idx + 1} down`}
                    className="p-1.5 rounded border border-[#CBB38B] bg-[#FFFDF7] text-[#381E0A] hover:bg-[#EBE0CB] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>

                  {isConfirmingDelete ? (
                    <div className="inline-flex items-center gap-1 ml-1">
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateItems(items.filter((entry) => entry.id !== item.id));
                          setConfirmDeleteKey(null);
                          clearFieldError(fieldKey);
                        }}
                        className="px-2 py-1 rounded bg-red-700 text-white text-[11px] font-bold hover:bg-red-800 cursor-pointer"
                      >
                        Remove
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteKey(null)}
                        className="px-2 py-1 rounded border border-[#CBB38B] bg-[#FFFDF7] text-[#381E0A] text-[11px] font-bold hover:bg-[#EBE0CB] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={items.length <= 1}
                      onClick={() => setConfirmDeleteKey(deleteToken)}
                      aria-label={`Delete item ${idx + 1}`}
                      title={
                        items.length <= 1
                          ? 'At least one item must remain.'
                          : 'Remove item'
                      }
                      className="p-1.5 rounded border border-[#CBB38B] bg-[#FFFDF7] text-[#7C471E] hover:text-red-700 hover:border-red-300 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <input
                id={inputId}
                type="text"
                data-field-key={fieldKey}
                value={item.text}
                maxLength={SOCIAL_IMPACT_LIMITS.listItem}
                aria-invalid={Boolean(errorMsg)}
                aria-describedby={errorMsg ? errorId : undefined}
                onChange={(e) => {
                  const nextText = e.target.value;
                  onUpdateItems(
                    items.map((entry) =>
                      entry.id === item.id ? { ...entry, text: nextText } : entry
                    )
                  );
                  clearFieldError(fieldKey);
                }}
                className={`w-full bg-[#FFFDF7] text-[#2B1D13] text-sm font-medium px-3 py-2 rounded-lg border focus:outline-none focus:ring-2 focus:ring-[#4A3222] ${
                  errorMsg ? 'border-red-600 bg-red-50/40' : 'border-[#CBB38B]'
                }`}
              />
              {errorMsg && (
                <p id={errorId} className="text-xs font-semibold text-red-700" role="alert">
                  {errorMsg}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="py-12 flex flex-col items-center justify-center gap-3 text-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#7C471E]" />
        <p className="text-sm font-bold text-[#5C3210]">
          Loading Social Impact page editor...
        </p>
      </div>
    );
  }

  return (
    <div ref={editorRootRef} className="space-y-5">
      {/* Top Honesty Reminder Banner */}
      <div className="p-4 rounded-xl bg-[#FFF8EC] border-2 border-[#D6BC90] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <HeartHandshake className="w-5 h-5 text-[#A34A1A] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-display text-sm sm:text-base font-bold text-[#381E0A]">
              {HONESTY_REMINDER_TEXT}
            </p>
            <p className="text-xs text-[#6B5645] mt-0.5">
              Source: {dataSource === 'supabase' ? 'Published in Supabase' : 'Default coursework draft'}
              {lastUpdatedAt ? ` · Last saved ${new Date(lastUpdatedAt).toLocaleString()}` : ''}
              {isDirty ? ' · Unsaved edits' : ''}
            </p>
          </div>
        </div>

        {/* Mode, Reset & Save Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Editor view mode"
            className="inline-flex rounded-lg border border-[#CBB38B] bg-[#FAF2DF] p-0.5"
          >
            <button
              type="button"
              onClick={() => setMode('edit')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                mode === 'edit'
                  ? 'bg-[#4A3222] text-[#F4ECDD]'
                  : 'text-[#5C3210] hover:bg-[#EBE0CB]'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('preview')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                mode === 'preview'
                  ? 'bg-[#4A3222] text-[#F4ECDD]'
                  : 'text-[#5C3210] hover:bg-[#EBE0CB]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setResetModalOpen(true)}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#FFFDF7] border border-[#CBB38B] hover:bg-[#EBE0CB] text-xs font-bold text-[#381E0A] transition-colors cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset to default</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#4A3222] hover:bg-[#3B2618] text-xs font-bold text-[#F4ECDD] transition-colors cursor-pointer disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>{saving ? 'Saving...' : 'Save'}</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`p-3.5 rounded-xl border flex items-start gap-2.5 text-xs sm:text-sm font-semibold ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : feedback.type === 'error'
              ? 'bg-red-50 border-red-300 text-red-900'
              : 'bg-[#FFF8EC] border-[#D6BC90] text-[#381E0A]'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          ) : feedback.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
          ) : (
            <Info className="w-4 h-4 text-[#A34A1A] shrink-0 mt-0.5" />
          )}
          <span className="flex-1">{feedback.text}</span>
        </div>
      )}

      {mode === 'preview' ? (
        <div className="bg-[#F4ECDD] border border-[rgba(74,50,34,0.18)] rounded-[16px] p-5 sm:p-8 lg:p-12">
          <div className="mb-6 pb-3 border-b border-[rgba(74,50,34,0.18)] flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#6B5645]">
            <span>Live Preview — Matches the public /social-impact layout</span>
            {isDirty && (
              <span className="text-[#A34A1A] font-bold">
                Showing unsaved draft changes
              </span>
            )}
          </div>
          <SocialImpactArticle content={draft} previewMode />
        </div>
      ) : (
        <div className="bg-[#FFFDF7] border border-[#D6BC90] rounded-xl overflow-hidden">
          {/* Section Sub-navigation Tabs */}
          <div
            role="tablist"
            aria-label="Social Impact page sections"
            className="flex flex-wrap gap-1.5 p-3 bg-[#FAF2DF] border-b border-[#D6BC90]"
          >
            {SECTION_TABS.map((tab, index) => {
              const isSelected = activeSection === tab.id;
              const errorCount = sectionErrorCounts[tab.id];
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => {
                    setActiveSection(tab.id);
                    setConfirmDeleteKey(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#4A3222] text-[#F4ECDD]'
                      : 'bg-[#FFFDF7] text-[#5C3210] border border-[#D6BC90] hover:bg-[#EBE0CB]'
                  }`}
                >
                  <span>
                    {index + 1}. {tab.label}
                  </span>
                  {errorCount > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                        isSelected ? 'bg-red-500 text-white' : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {errorCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Active Section Form Panel */}
          <div className="p-4 sm:p-6 space-y-5">
            {activeSection === 'header' && (
              <div className="space-y-4">
                {renderInlineHonestyReminder(
                  'Keep the Proposed status accurate. The "Proposed CSR Program" chip and notice inform visitors this is a coursework proposal.'
                )}

                {renderSingleInput('header.title', 'Page Title (H1)', draft.header.title, (next) =>
                  setDraft((prev) => ({ ...prev, header: { ...prev.header, title: next } }))
                )}

                {renderSingleInput(
                  'header.subtitle',
                  'Subtitle',
                  draft.header.subtitle,
                  (next) =>
                    setDraft((prev) => ({
                      ...prev,
                      header: { ...prev.header, subtitle: next },
                    }))
                )}

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label
                      htmlFor="si-proposed-label-locked"
                      className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#381E0A]"
                    >
                      <Lock className="w-3.5 h-3.5 text-[#6B5645]" aria-hidden="true" />
                      <span>Program Status Chip (Locked)</span>
                    </label>
                    <span className="text-[11px] font-semibold text-[#6B5645]">
                      Read-only
                    </span>
                  </div>
                  <input
                    id="si-proposed-label-locked"
                    type="text"
                    readOnly
                    value={LOCKED_PROPOSED_LABEL}
                    aria-readonly="true"
                    className="w-full bg-[#EBE0CB] text-[#2B1D13] text-sm font-semibold px-3.5 py-2.5 rounded-lg border border-[rgba(74,50,34,0.22)] cursor-not-allowed"
                  />
                  <p className="mt-1 text-xs text-[#6B5645]">
                    This chip is locked and always remains visible on the public page.
                  </p>
                </div>

                {renderTextArea(
                  'header.notice',
                  'Proposed-Program Notice',
                  draft.header.notice,
                  (next) =>
                    setDraft((prev) => ({
                      ...prev,
                      header: { ...prev.header, notice: next },
                    })),
                  4
                )}
              </div>
            )}

            {activeSection === 'glance' && (
              <div className="space-y-4">
                <div className="p-3 rounded-lg bg-[#FFF8EC] border border-[#D6BC90] flex items-start gap-2.5 text-xs sm:text-sm text-[#5C3210]">
                  <Info className="w-4 h-4 text-[#A34A1A] shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="font-semibold text-[#381E0A]">
                    Keep these items consistent with the sections below. Do not add claims or results that are not real.
                  </p>
                </div>

                {renderSingleInput(
                  'glance.label',
                  'Strip Heading',
                  draft.glance.label,
                  (next) =>
                    setDraft((prev) => ({
                      ...prev,
                      glance: { ...prev.glance, label: next },
                    }))
                )}

                <div className="space-y-3 pt-2 border-t border-[#E6D5B8]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs sm:text-sm font-bold text-[#381E0A]">
                      At a glance items ({draft.glance.items.length} / 5, min 3)
                    </span>
                    <button
                      type="button"
                      disabled={draft.glance.items.length >= 5}
                      onClick={() => {
                        if (draft.glance.items.length >= 5) return;
                        setDraft((prev) => ({
                          ...prev,
                          glance: {
                            ...prev.glance,
                            items: [
                              ...prev.glance.items,
                              { id: createItemId('glance'), label: '', value: '' },
                            ],
                          },
                        }));
                        clearFieldError('glance.items');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FBF6EA] border border-[#CBB38B] hover:bg-[#EBE0CB] text-xs font-bold text-[#381E0A] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add glance item</span>
                    </button>
                  </div>

                  {validationErrors['glance.items'] && (
                    <p className="text-xs font-semibold text-red-700" role="alert">
                      {validationErrors['glance.items']}
                    </p>
                  )}

                  <div className="space-y-3">
                    {draft.glance.items.map((item, idx) => {
                      const labelKey = `glance.items.${item.id}.label`;
                      const valueKey = `glance.items.${item.id}.value`;
                      const labelErr = validationErrors[labelKey];
                      const valueErr = validationErrors[valueKey];
                      const deleteToken = `glance.items:${item.id}`;
                      const isConfirming = confirmDeleteKey === deleteToken;

                      return (
                        <div
                          key={item.id}
                          className="p-3.5 rounded-lg bg-[#FAF2DF] border border-[#D6BC90] space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#5C3210]">
                              Item {idx + 1}
                            </span>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() =>
                                  setDraft((prev) => ({
                                    ...prev,
                                    glance: {
                                      ...prev.glance,
                                      items: moveArrayItem(prev.glance.items, idx, -1),
                                    },
                                  }))
                                }
                                aria-label={`Move glance item ${idx + 1} up`}
                                className="p-1.5 rounded border border-[#CBB38B] bg-[#FFFDF7] text-[#381E0A] hover:bg-[#EBE0CB] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                disabled={idx === draft.glance.items.length - 1}
                                onClick={() =>
                                  setDraft((prev) => ({
                                    ...prev,
                                    glance: {
                                      ...prev.glance,
                                      items: moveArrayItem(prev.glance.items, idx, 1),
                                    },
                                  }))
                                }
                                aria-label={`Move glance item ${idx + 1} down`}
                                className="p-1.5 rounded border border-[#CBB38B] bg-[#FFFDF7] text-[#381E0A] hover:bg-[#EBE0CB] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>

                              {isConfirming ? (
                                <div className="inline-flex items-center gap-1 ml-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (draft.glance.items.length <= 3) return;
                                      setDraft((prev) => ({
                                        ...prev,
                                        glance: {
                                          ...prev.glance,
                                          items: prev.glance.items.filter(
                                            (g) => g.id !== item.id
                                          ),
                                        },
                                      }));
                                      setConfirmDeleteKey(null);
                                      clearFieldError(labelKey);
                                      clearFieldError(valueKey);
                                    }}
                                    className="px-2 py-1 rounded bg-red-700 text-white text-[11px] font-bold hover:bg-red-800 cursor-pointer"
                                  >
                                    Remove
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteKey(null)}
                                    className="px-2 py-1 rounded border border-[#CBB38B] bg-[#FFFDF7] text-[#381E0A] text-[11px] font-bold hover:bg-[#EBE0CB] cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={draft.glance.items.length <= 3}
                                  onClick={() => setConfirmDeleteKey(deleteToken)}
                                  aria-label={`Delete glance item ${idx + 1}`}
                                  title={
                                    draft.glance.items.length <= 3
                                      ? 'At least 3 items must remain.'
                                      : 'Remove item'
                                  }
                                  className="p-1.5 rounded border border-[#CBB38B] bg-[#FFFDF7] text-[#7C471E] hover:text-red-700 hover:border-red-300 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                              {renderFieldHeader(
                                `si-field-${labelKey}`,
                                'Label',
                                item.label,
                                SOCIAL_IMPACT_LIMITS.singleLine
                              )}
                              <input
                                id={`si-field-${labelKey}`}
                                type="text"
                                data-field-key={labelKey}
                                value={item.label}
                                maxLength={SOCIAL_IMPACT_LIMITS.singleLine}
                                aria-invalid={Boolean(labelErr)}
                                aria-describedby={labelErr ? `si-err-${labelKey}` : undefined}
                                onChange={(e) => {
                                  const nextVal = e.target.value;
                                  setDraft((prev) => ({
                                    ...prev,
                                    glance: {
                                      ...prev.glance,
                                      items: prev.glance.items.map((g) =>
                                        g.id === item.id ? { ...g, label: nextVal } : g
                                      ),
                                    },
                                  }));
                                  clearFieldError(labelKey);
                                }}
                                className={`w-full bg-[#FFFDF7] text-[#2B1D13] text-sm font-medium px-3 py-2 rounded-lg border focus:outline-none focus:ring-2 focus:ring-[#4A3222] ${
                                  labelErr ? 'border-red-600 bg-red-50/40' : 'border-[#CBB38B]'
                                }`}
                              />
                              {labelErr && (
                                <p
                                  id={`si-err-${labelKey}`}
                                  className="mt-1 text-xs font-semibold text-red-700"
                                  role="alert"
                                >
                                  {labelErr}
                                </p>
                              )}
                            </div>

                            <div>
                              {renderFieldHeader(
                                `si-field-${valueKey}`,
                                'Value',
                                item.value,
                                SOCIAL_IMPACT_LIMITS.singleLine
                              )}
                              <input
                                id={`si-field-${valueKey}`}
                                type="text"
                                data-field-key={valueKey}
                                value={item.value}
                                maxLength={SOCIAL_IMPACT_LIMITS.singleLine}
                                aria-invalid={Boolean(valueErr)}
                                aria-describedby={valueErr ? `si-err-${valueKey}` : undefined}
                                onChange={(e) => {
                                  const nextVal = e.target.value;
                                  setDraft((prev) => ({
                                    ...prev,
                                    glance: {
                                      ...prev.glance,
                                      items: prev.glance.items.map((g) =>
                                        g.id === item.id ? { ...g, value: nextVal } : g
                                      ),
                                    },
                                  }));
                                  clearFieldError(valueKey);
                                }}
                                className={`w-full bg-[#FFFDF7] text-[#2B1D13] text-sm font-medium px-3 py-2 rounded-lg border focus:outline-none focus:ring-2 focus:ring-[#4A3222] ${
                                  valueErr ? 'border-red-600 bg-red-50/40' : 'border-[#CBB38B]'
                                }`}
                              />
                              {valueErr && (
                                <p
                                  id={`si-err-${valueKey}`}
                                  className="mt-1 text-xs font-semibold text-red-700"
                                  role="alert"
                                >
                                  {valueErr}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {activeSection === 'commitment' && (
              <div className="space-y-4">
                {renderSingleInput(
                  'commitment.heading',
                  'Section Heading',
                  draft.commitment.heading,
                  (next) =>
                    setDraft((prev) => ({
                      ...prev,
                      commitment: { ...prev.commitment, heading: next },
                    }))
                )}

                {renderTextArea(
                  'commitment.body',
                  'Commitment Statement',
                  draft.commitment.body,
                  (next) =>
                    setDraft((prev) => ({
                      ...prev,
                      commitment: { ...prev.commitment, body: next },
                    })),
                  5
                )}
              </div>
            )}

            {activeSection === 'program' && (
              <div className="space-y-4">
                {renderInlineHonestyReminder(
                  'This section describes the Proposed CSR program concept only. Keep wording framed as planned or proposed.'
                )}

                {renderSingleInput(
                  'program.heading',
                  'Section Heading',
                  draft.program.heading,
                  (next) =>
                    setDraft((prev) => ({
                      ...prev,
                      program: { ...prev.program, heading: next },
                    }))
                )}

                {renderSingleInput(
                  'program.name',
                  'Program Name (displayed with Proposed chip)',
                  draft.program.name,
                  (next) =>
                    setDraft((prev) => ({
                      ...prev,
                      program: { ...prev.program, name: next },
                    }))
                )}

                {renderSingleInput(
                  'program.background_label',
                  'Background Label',
                  draft.program.background_label,
                  (next) =>
                    setDraft((prev) => ({
                      ...prev,
                      program: { ...prev.program, background_label: next },
                    }))
                )}

                {renderTextArea(
                  'program.background',
                  'Background Text',
                  draft.program.background,
                  (next) =>
                    setDraft((prev) => ({
                      ...prev,
                      program: { ...prev.program, background: next },
                    })),
                  4
                )}

                {renderSingleInput(
                  'program.problems_label',
                  'Problems List Label',
                  draft.program.problems_label,
                  (next) =>
                    setDraft((prev) => ({
                      ...prev,
                      program: { ...prev.program, problems_label: next },
                    }))
                )}

                {renderSimpleTextListEditor(
                  'program.problems',
                  'Problems We Want to Address',
                  draft.program.problems,
                  (next) =>
                    setDraft((prev) => ({
                      ...prev,
                      program: { ...prev.program, problems: next },
                    })),
                  'Add problem'
                )}
              </div>
            )}

            {activeSection === 'objectives' && (
              <div className="space-y-4">
                {renderSingleInput(
                  'objectives.heading',
                  'Section Heading',
                  draft.objectives.heading,
                  (next) =>
                    setDraft((prev) => ({
                      ...prev,
                      objectives: { ...prev.objectives, heading: next },
                    }))
                )}

                {renderSingleInput(
                  'objectives.objectives_label',
                  'Objectives Label',
                  draft.objectives.objectives_label,
                  (next) =>
                    setDraft((prev) => ({
                      ...prev,
                      objectives: { ...prev.objectives, objectives_label: next },
                    }))
                )}

                {renderSimpleTextListEditor(
                  'objectives.objectives',
                  'Objectives List',
                  draft.objectives.objectives,
                  (next) =>
                    setDraft((prev) => ({
                      ...prev,
                      objectives: { ...prev.objectives, objectives: next },
                    })),
                  'Add objective'
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#E6D5B8]">
                  <div className="space-y-4">
                    {renderSingleInput(
                      'objectives.beneficiaries_label',
                      'Target Beneficiaries Label',
                      draft.objectives.beneficiaries_label,
                      (next) =>
                        setDraft((prev) => ({
                          ...prev,
                          objectives: { ...prev.objectives, beneficiaries_label: next },
                        }))
                    )}

                    {renderTextArea(
                      'objectives.beneficiaries',
                      'Target Beneficiaries',
                      draft.objectives.beneficiaries,
                      (next) =>
                        setDraft((prev) => ({
                          ...prev,
                          objectives: { ...prev.objectives, beneficiaries: next },
                        })),
                      3
                    )}
                  </div>

                  <div className="space-y-4">
                    {renderSingleInput(
                      'objectives.planned_size_label',
                      'Planned Size Label',
                      draft.objectives.planned_size_label,
                      (next) =>
                        setDraft((prev) => ({
                          ...prev,
                          objectives: { ...prev.objectives, planned_size_label: next },
                        }))
                    )}

                    {renderTextArea(
                      'objectives.planned_size',
                      'Planned Size',
                      draft.objectives.planned_size,
                      (next) =>
                        setDraft((prev) => ({
                          ...prev,
                          objectives: { ...prev.objectives, planned_size: next },
                        })),
                      3
                    )}
                  </div>
                </div>
              </div>
            )}

            {activeSection === 'activities' && (
              <div className="space-y-4">
                {renderInlineHonestyReminder(
                  'Describe planned stages and format only. Do not enter completed dates, school names, or past attendance figures.'
                )}

                {renderSingleInput(
                  'activities.heading',
                  'Section Heading',
                  draft.activities.heading,
                  (next) =>
                    setDraft((prev) => ({
                      ...prev,
                      activities: { ...prev.activities, heading: next },
                    }))
                )}

                {renderTextArea(
                  'activities.format',
                  'Planned Format',
                  draft.activities.format,
                  (next) =>
                    setDraft((prev) => ({
                      ...prev,
                      activities: { ...prev.activities, format: next },
                    })),
                  2
                )}

                {/* Stages Table Editor */}
                <div className="space-y-3 pt-2 border-t border-[#E6D5B8]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs sm:text-sm font-bold text-[#381E0A]">
                      Planned Activity Stages ({draft.activities.stages.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setDraft((prev) => ({
                          ...prev,
                          activities: {
                            ...prev.activities,
                            stages: [
                              ...prev.activities.stages,
                              { id: createItemId('stage'), stage: '', plan: '' },
                            ],
                          },
                        }));
                        clearFieldError('activities.stages');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FBF6EA] border border-[#CBB38B] hover:bg-[#EBE0CB] text-xs font-bold text-[#381E0A] transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add stage row</span>
                    </button>
                  </div>

                  <div className="space-y-3">
                    {draft.activities.stages.map((row, idx) => {
                      const stageKey = `activities.stages.${row.id}.stage`;
                      const planKey = `activities.stages.${row.id}.plan`;
                      const stageErr = validationErrors[stageKey];
                      const planErr = validationErrors[planKey];
                      const deleteToken = `activities.stages:${row.id}`;
                      const isConfirming = confirmDeleteKey === deleteToken;

                      return (
                        <div
                          key={row.id}
                          className="p-3.5 rounded-lg bg-[#FAF2DF] border border-[#D6BC90] space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#5C3210]">
                              Row {idx + 1}
                            </span>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() =>
                                  setDraft((prev) => ({
                                    ...prev,
                                    activities: {
                                      ...prev.activities,
                                      stages: moveArrayItem(prev.activities.stages, idx, -1),
                                    },
                                  }))
                                }
                                aria-label={`Move stage row ${idx + 1} up`}
                                className="p-1.5 rounded border border-[#CBB38B] bg-[#FFFDF7] text-[#381E0A] hover:bg-[#EBE0CB] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                disabled={idx === draft.activities.stages.length - 1}
                                onClick={() =>
                                  setDraft((prev) => ({
                                    ...prev,
                                    activities: {
                                      ...prev.activities,
                                      stages: moveArrayItem(prev.activities.stages, idx, 1),
                                    },
                                  }))
                                }
                                aria-label={`Move stage row ${idx + 1} down`}
                                className="p-1.5 rounded border border-[#CBB38B] bg-[#FFFDF7] text-[#381E0A] hover:bg-[#EBE0CB] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>

                              {isConfirming ? (
                                <div className="inline-flex items-center gap-1 ml-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDraft((prev) => ({
                                        ...prev,
                                        activities: {
                                          ...prev.activities,
                                          stages: prev.activities.stages.filter(
                                            (s) => s.id !== row.id
                                          ),
                                        },
                                      }));
                                      setConfirmDeleteKey(null);
                                      clearFieldError(stageKey);
                                      clearFieldError(planKey);
                                    }}
                                    className="px-2 py-1 rounded bg-red-700 text-white text-[11px] font-bold hover:bg-red-800 cursor-pointer"
                                  >
                                    Remove
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteKey(null)}
                                    className="px-2 py-1 rounded border border-[#CBB38B] bg-[#FFFDF7] text-[#381E0A] text-[11px] font-bold hover:bg-[#EBE0CB] cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={draft.activities.stages.length <= 1}
                                  onClick={() => setConfirmDeleteKey(deleteToken)}
                                  aria-label={`Delete stage row ${idx + 1}`}
                                  className="p-1.5 rounded border border-[#CBB38B] bg-[#FFFDF7] text-[#7C471E] hover:text-red-700 hover:border-red-300 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                            <div className="md:col-span-5">
                              {renderFieldHeader(
                                `si-field-${stageKey}`,
                                'Stage',
                                row.stage,
                                SOCIAL_IMPACT_LIMITS.singleLine
                              )}
                              <input
                                id={`si-field-${stageKey}`}
                                type="text"
                                data-field-key={stageKey}
                                value={row.stage}
                                maxLength={SOCIAL_IMPACT_LIMITS.singleLine}
                                aria-invalid={Boolean(stageErr)}
                                aria-describedby={stageErr ? `si-err-${stageKey}` : undefined}
                                onChange={(e) => {
                                  const nextVal = e.target.value;
                                  setDraft((prev) => ({
                                    ...prev,
                                    activities: {
                                      ...prev.activities,
                                      stages: prev.activities.stages.map((s) =>
                                        s.id === row.id ? { ...s, stage: nextVal } : s
                                      ),
                                    },
                                  }));
                                  clearFieldError(stageKey);
                                }}
                                className={`w-full bg-[#FFFDF7] text-[#2B1D13] text-sm font-medium px-3 py-2 rounded-lg border focus:outline-none focus:ring-2 focus:ring-[#4A3222] ${
                                  stageErr ? 'border-red-600 bg-red-50/40' : 'border-[#CBB38B]'
                                }`}
                              />
                              {stageErr && (
                                <p
                                  id={`si-err-${stageKey}`}
                                  className="mt-1 text-xs font-semibold text-red-700"
                                  role="alert"
                                >
                                  {stageErr}
                                </p>
                              )}
                            </div>

                            <div className="md:col-span-7">
                              {renderFieldHeader(
                                `si-field-${planKey}`,
                                'Plan',
                                row.plan,
                                SOCIAL_IMPACT_LIMITS.tablePlan
                              )}
                              <input
                                id={`si-field-${planKey}`}
                                type="text"
                                data-field-key={planKey}
                                value={row.plan}
                                maxLength={SOCIAL_IMPACT_LIMITS.tablePlan}
                                aria-invalid={Boolean(planErr)}
                                aria-describedby={planErr ? `si-err-${planKey}` : undefined}
                                onChange={(e) => {
                                  const nextVal = e.target.value;
                                  setDraft((prev) => ({
                                    ...prev,
                                    activities: {
                                      ...prev.activities,
                                      stages: prev.activities.stages.map((s) =>
                                        s.id === row.id ? { ...s, plan: nextVal } : s
                                      ),
                                    },
                                  }));
                                  clearFieldError(planKey);
                                }}
                                className={`w-full bg-[#FFFDF7] text-[#2B1D13] text-sm font-medium px-3 py-2 rounded-lg border focus:outline-none focus:ring-2 focus:ring-[#4A3222] ${
                                  planErr ? 'border-red-600 bg-red-50/40' : 'border-[#CBB38B]'
                                }`}
                              />
                              {planErr && (
                                <p
                                  id={`si-err-${planKey}`}
                                  className="mt-1 text-xs font-semibold text-red-700"
                                  role="alert"
                                >
                                  {planErr}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {renderTextArea(
                  'activities.facilitator_note',
                  'Facilitator Note',
                  draft.activities.facilitator_note,
                  (next) =>
                    setDraft((prev) => ({
                      ...prev,
                      activities: { ...prev.activities, facilitator_note: next },
                    })),
                  2
                )}
              </div>
            )}

            {activeSection === 'impact' && (
              <div className="space-y-4">
                {renderInlineHonestyReminder(
                  'State expected outcomes only—never real participant counts or measured impact claims.'
                )}

                {renderSingleInput(
                  'impact.heading',
                  'Section Heading',
                  draft.impact.heading,
                  (next) =>
                    setDraft((prev) => ({
                      ...prev,
                      impact: { ...prev.impact, heading: next },
                    }))
                )}

                <div className="space-y-3 pt-2 border-t border-[#E6D5B8]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs sm:text-sm font-bold text-[#381E0A]">
                      Expected Outcomes ({draft.impact.items.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setDraft((prev) => ({
                          ...prev,
                          impact: {
                            ...prev.impact,
                            items: [
                              ...prev.impact.items,
                              { id: createItemId('imp'), label: '', text: '' },
                            ],
                          },
                        }));
                        clearFieldError('impact.items');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FBF6EA] border border-[#CBB38B] hover:bg-[#EBE0CB] text-xs font-bold text-[#381E0A] transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add impact row</span>
                    </button>
                  </div>

                  <div className="space-y-3">
                    {draft.impact.items.map((item, idx) => {
                      const labelKey = `impact.items.${item.id}.label`;
                      const textKey = `impact.items.${item.id}.text`;
                      const labelErr = validationErrors[labelKey];
                      const textErr = validationErrors[textKey];
                      const deleteToken = `impact.items:${item.id}`;
                      const isConfirming = confirmDeleteKey === deleteToken;

                      return (
                        <div
                          key={item.id}
                          className="p-3.5 rounded-lg bg-[#FAF2DF] border border-[#D6BC90] space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#5C3210]">
                              Outcome {idx + 1}
                            </span>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() =>
                                  setDraft((prev) => ({
                                    ...prev,
                                    impact: {
                                      ...prev.impact,
                                      items: moveArrayItem(prev.impact.items, idx, -1),
                                    },
                                  }))
                                }
                                aria-label={`Move outcome ${idx + 1} up`}
                                className="p-1.5 rounded border border-[#CBB38B] bg-[#FFFDF7] text-[#381E0A] hover:bg-[#EBE0CB] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                disabled={idx === draft.impact.items.length - 1}
                                onClick={() =>
                                  setDraft((prev) => ({
                                    ...prev,
                                    impact: {
                                      ...prev.impact,
                                      items: moveArrayItem(prev.impact.items, idx, 1),
                                    },
                                  }))
                                }
                                aria-label={`Move outcome ${idx + 1} down`}
                                className="p-1.5 rounded border border-[#CBB38B] bg-[#FFFDF7] text-[#381E0A] hover:bg-[#EBE0CB] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>

                              {isConfirming ? (
                                <div className="inline-flex items-center gap-1 ml-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDraft((prev) => ({
                                        ...prev,
                                        impact: {
                                          ...prev.impact,
                                          items: prev.impact.items.filter(
                                            (entry) => entry.id !== item.id
                                          ),
                                        },
                                      }));
                                      setConfirmDeleteKey(null);
                                      clearFieldError(labelKey);
                                      clearFieldError(textKey);
                                    }}
                                    className="px-2 py-1 rounded bg-red-700 text-white text-[11px] font-bold hover:bg-red-800 cursor-pointer"
                                  >
                                    Remove
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteKey(null)}
                                    className="px-2 py-1 rounded border border-[#CBB38B] bg-[#FFFDF7] text-[#381E0A] text-[11px] font-bold hover:bg-[#EBE0CB] cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={draft.impact.items.length <= 1}
                                  onClick={() => setConfirmDeleteKey(deleteToken)}
                                  aria-label={`Delete outcome ${idx + 1}`}
                                  className="p-1.5 rounded border border-[#CBB38B] bg-[#FFFDF7] text-[#7C471E] hover:text-red-700 hover:border-red-300 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="space-y-3">
                            <div>
                              {renderFieldHeader(
                                `si-field-${labelKey}`,
                                'Row Label',
                                item.label,
                                SOCIAL_IMPACT_LIMITS.singleLine
                              )}
                              <input
                                id={`si-field-${labelKey}`}
                                type="text"
                                data-field-key={labelKey}
                                value={item.label}
                                maxLength={SOCIAL_IMPACT_LIMITS.singleLine}
                                aria-invalid={Boolean(labelErr)}
                                aria-describedby={labelErr ? `si-err-${labelKey}` : undefined}
                                onChange={(e) => {
                                  const nextVal = e.target.value;
                                  setDraft((prev) => ({
                                    ...prev,
                                    impact: {
                                      ...prev.impact,
                                      items: prev.impact.items.map((entry) =>
                                        entry.id === item.id
                                          ? { ...entry, label: nextVal }
                                          : entry
                                      ),
                                    },
                                  }));
                                  clearFieldError(labelKey);
                                }}
                                className={`w-full bg-[#FFFDF7] text-[#2B1D13] text-sm font-medium px-3 py-2 rounded-lg border focus:outline-none focus:ring-2 focus:ring-[#4A3222] ${
                                  labelErr
                                    ? 'border-red-600 bg-red-50/40'
                                    : 'border-[#CBB38B]'
                                }`}
                              />
                              {labelErr && (
                                <p
                                  id={`si-err-${labelKey}`}
                                  className="mt-1 text-xs font-semibold text-red-700"
                                  role="alert"
                                >
                                  {labelErr}
                                </p>
                              )}
                            </div>

                            <div>
                              {renderFieldHeader(
                                `si-field-${textKey}`,
                                'Description',
                                item.text,
                                SOCIAL_IMPACT_LIMITS.multiLine
                              )}
                              <textarea
                                id={`si-field-${textKey}`}
                                rows={3}
                                data-field-key={textKey}
                                value={item.text}
                                maxLength={SOCIAL_IMPACT_LIMITS.multiLine}
                                aria-invalid={Boolean(textErr)}
                                aria-describedby={textErr ? `si-err-${textKey}` : undefined}
                                onChange={(e) => {
                                  const nextVal = e.target.value;
                                  setDraft((prev) => ({
                                    ...prev,
                                    impact: {
                                      ...prev.impact,
                                      items: prev.impact.items.map((entry) =>
                                        entry.id === item.id
                                          ? { ...entry, text: nextVal }
                                          : entry
                                      ),
                                    },
                                  }));
                                  clearFieldError(textKey);
                                }}
                                className={`w-full bg-[#FFFDF7] text-[#2B1D13] text-sm font-medium px-3 py-2 rounded-lg border focus:outline-none focus:ring-2 focus:ring-[#4A3222] ${
                                  textErr ? 'border-red-600 bg-red-50/40' : 'border-[#CBB38B]'
                                }`}
                              />
                              {textErr && (
                                <p
                                  id={`si-err-${textKey}`}
                                  className="mt-1 text-xs font-semibold text-red-700"
                                  role="alert"
                                >
                                  {textErr}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {activeSection === 'sdgs' && (
              <div className="space-y-4">
                {renderSingleInput('sdgs.heading', 'Section Heading', draft.sdgs.heading, (next) =>
                  setDraft((prev) => ({ ...prev, sdgs: { ...prev.sdgs, heading: next } }))
                )}

                {renderSingleInput('sdgs.badge', 'SDG Badge Text', draft.sdgs.badge, (next) =>
                  setDraft((prev) => ({ ...prev, sdgs: { ...prev.sdgs, badge: next } }))
                )}

                {renderTextArea(
                  'sdgs.explanation',
                  'Alignment Explanation',
                  draft.sdgs.explanation,
                  (next) =>
                    setDraft((prev) => ({
                      ...prev,
                      sdgs: { ...prev.sdgs, explanation: next },
                    })),
                  4
                )}
              </div>
            )}

            {activeSection === 'sustainability' && (
              <div className="space-y-4">
                {renderInlineHonestyReminder(
                  'Keep the partnership note honest about whether any external partner exists yet.'
                )}

                {renderSingleInput(
                  'sustainability.heading',
                  'Section Heading',
                  draft.sustainability.heading,
                  (next) =>
                    setDraft((prev) => ({
                      ...prev,
                      sustainability: { ...prev.sustainability, heading: next },
                    }))
                )}

                {renderSimpleTextListEditor(
                  'sustainability.items',
                  'Sustainability Principles',
                  draft.sustainability.items,
                  (next) =>
                    setDraft((prev) => ({
                      ...prev,
                      sustainability: { ...prev.sustainability, items: next },
                    })),
                  'Add point'
                )}

                {renderTextArea(
                  'sustainability.partnership_note',
                  'Partnership Note',
                  draft.sustainability.partnership_note,
                  (next) =>
                    setDraft((prev) => ({
                      ...prev,
                      sustainability: {
                        ...prev.sustainability,
                        partnership_note: next,
                      },
                    })),
                  3
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reset to Default Confirmation Modal */}
      {resetModalOpen && (
        <Modal
          isOpen={true}
          onClose={() => setResetModalOpen(false)}
          title="Reset Social Impact to default?"
        >
          <div className="space-y-4">
            <p className="text-sm text-[#2B1D13] leading-relaxed">
              This will restore all eight Social Impact sections in the editor to the default{' '}
              <strong>Imaginers Digital Basics</strong> proposal text. Your live public page
              will not change until you click <strong>Save</strong>.
            </p>
            <div className="flex justify-end gap-2 pt-3 border-t border-[#D6BC90]">
              <button
                type="button"
                onClick={() => setResetModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-[#CBB38B] bg-[#FFFDF7] hover:bg-[#EBE0CB] text-xs font-bold text-[#381E0A] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmResetToDefault}
                className="px-4 py-2 rounded-lg bg-[#4A3222] hover:bg-[#3B2618] text-xs font-bold text-[#F4ECDD] cursor-pointer"
              >
                Restore defaults
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
