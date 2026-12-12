/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getSupabaseClient, getSupabaseProjectHost, isSupabaseConfigured } from './supabase';
import { authService } from './authService';
import { SocialImpactContent } from '../types';
import {
  DEFAULT_SOCIAL_IMPACT_CONTENT,
  cloneSocialImpactContent,
  normalizeSocialImpactContent,
  validateAndSanitizeSocialImpact,
} from '../data/socialImpactDefault';

export interface SocialImpactLoadResult {
  content: SocialImpactContent;
  source: 'supabase' | 'default';
  updatedAt?: string;
}

export interface SocialImpactSaveResult {
  success: boolean;
  data?: SocialImpactContent;
  updatedAt?: string;
  error?: string;
}

export const socialImpactService = {
  /**
   * Loads Social Impact content from Supabase (`social_impact_page` id = 'main').
   * Always falls back safely to DEFAULT_SOCIAL_IMPACT_CONTENT when Supabase is
   * unconfigured, empty, unreachable, or returns an error.
   */
  async getContent(): Promise<SocialImpactLoadResult> {
    const client = getSupabaseClient();
    if (!isSupabaseConfigured() || !client) {
      return {
        content: cloneSocialImpactContent(DEFAULT_SOCIAL_IMPACT_CONTENT),
        source: 'default',
      };
    }

    try {
      const { data, error } = await client
        .from('social_impact_page')
        .select('content, updated_at')
        .eq('id', 'main')
        .maybeSingle();

      if (error || !data || !data.content) {
        if (error) {
          console.warn('Using default Social Impact content (Supabase read notice):', error.message);
        }
        return {
          content: cloneSocialImpactContent(DEFAULT_SOCIAL_IMPACT_CONTENT),
          source: 'default',
        };
      }

      return {
        content: normalizeSocialImpactContent(data.content),
        source: 'supabase',
        updatedAt: typeof data.updated_at === 'string' ? data.updated_at : undefined,
      };
    } catch (err) {
      console.warn('Error fetching social_impact_page; falling back to default:', err);
      return {
        content: cloneSocialImpactContent(DEFAULT_SOCIAL_IMPACT_CONTENT),
        source: 'default',
      };
    }
  },

  /**
   * Persists sanitized Social Impact content to Supabase (`social_impact_page` id = 'main').
   * Enforces authenticated admin JWT verification and strict field validation.
   */
  async saveContent(draft: SocialImpactContent): Promise<SocialImpactSaveResult> {
    const validation = validateAndSanitizeSocialImpact(draft);
    if (!validation.valid) {
      const firstError = validation.firstErrorKey
        ? validation.errors[validation.firstErrorKey]
        : 'Please fix the highlighted validation errors before saving.';
      return {
        success: false,
        error: firstError,
      };
    }

    const client = getSupabaseClient();
    if (!isSupabaseConfigured() || !client) {
      return {
        success: false,
        error: 'Supabase is not configured. Connect Supabase environment variables to publish edits.',
      };
    }

    const sessionCheck = await authService.ensureAuthenticatedSession('social_impact_page.saveContent');
    if (!sessionCheck.ok) {
      return {
        success: false,
        error: sessionCheck.error || 'Administrator authentication is required to save changes.',
      };
    }

    const projectHost = getSupabaseProjectHost();
    const safeContent = normalizeSocialImpactContent(validation.sanitized);
    const updatedAt = new Date().toISOString();

    try {
      // 1. Update existing singleton row first
      const { data: updatedRow, error: updateError } = await client
        .from('social_impact_page')
        .update({
          content: safeContent,
          updated_at: updatedAt,
        })
        .eq('id', 'main')
        .select('content, updated_at')
        .maybeSingle();

      if (updateError) {
        console.error('[SupabaseDiag:WriteError]', {
          table: 'social_impact_page',
          operation: 'update',
          projectHost,
          userId: sessionCheck.user?.id ?? null,
          message: updateError.message,
        });
        return {
          success: false,
          error: `Database save failed: ${updateError.message}`,
        };
      }

      if (updatedRow) {
        return {
          success: true,
          data: normalizeSocialImpactContent(updatedRow.content ?? safeContent),
          updatedAt: updatedRow.updated_at || updatedAt,
        };
      }

      // 2. Check if row exists (rejected by RLS USING policy) vs missing
      const { data: existingRow, error: checkError } = await client
        .from('social_impact_page')
        .select('id')
        .eq('id', 'main')
        .maybeSingle();

      if (!checkError && existingRow) {
        return {
          success: false,
          error: `Database save failed: Account "${sessionCheck.user?.email || 'current user'}" lacks write permission (RLS policy) on social_impact_page.`,
        };
      }

      // 3. Insert initial singleton row
      const { data: insertedRow, error: insertError } = await client
        .from('social_impact_page')
        .insert({
          id: 'main',
          content: safeContent,
          updated_at: updatedAt,
        })
        .select('content, updated_at')
        .single();

      if (insertError) {
        console.error('[SupabaseDiag:WriteError]', {
          table: 'social_impact_page',
          operation: 'insert',
          projectHost,
          userId: sessionCheck.user?.id ?? null,
          message: insertError.message,
        });
        return {
          success: false,
          error: `Database save failed: ${insertError.message}`,
        };
      }

      return {
        success: true,
        data: normalizeSocialImpactContent(insertedRow?.content ?? safeContent),
        updatedAt: insertedRow?.updated_at || updatedAt,
      };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Unable to save Social Impact content.',
      };
    }
  },
};
