/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Utility functions for generating dynamic, deployment-independent application and article URLs.
 */

/**
 * Returns the current application base path without a trailing slash.
 * Derived dynamically from Vite's BASE_URL configuration.
 * For root deployments (such as custom domains and root preview environments), returns empty string "".
 * For subdirectory deployments configured via VITE_BASE_PATH, returns the configured path without trailing slash.
 */
export const getAppBasePath = (): string => {
  const rawBase = typeof import.meta !== 'undefined' && import.meta.env ? (import.meta.env.BASE_URL || '/') : '/';
  const cleanBase = rawBase.replace(/\/$/, '');
  if (cleanBase && cleanBase !== '/') {
    return cleanBase;
  }
  return '';
};

/**
 * Generates an absolute, deployment-independent share URL for an article.
 * Dynamically uses the current browser origin and application base path without hardcoding any domain or subdirectory.
 *
 * @param slug The article slug (e.g. "contoh-artikel")
 * @returns Absolute URL string suitable for copying to clipboard or sharing
 */
export const getArticleShareUrl = (slug: string): string => {
  if (!slug) return typeof window !== 'undefined' ? window.location.href : '';

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const basePath = getAppBasePath();
  const cleanSlug = encodeURIComponent(slug.trim());

  // Join basePath and route ensuring clean single slashes
  const path = `${basePath}/article/${cleanSlug}`.replace(/\/+/g, '/');

  return `${origin}${path}`;
};

/**
 * Generates an absolute, safe public URL for a Portfolio project section hash
 * (e.g., https://imaginiv.site/portfolio#cafe-storytelling).
 * Respects the configured Vite BASE_URL so both custom-domain and subdirectory
 * deployments resolve cleanly without ever exposing storage URLs or tokens.
 */
export const getPortfolioShareUrl = (projectHash: string): string => {
  const cleanHash = projectHash.trim().replace(/^#+/, '');
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://imaginiv.site';
  const basePath = getAppBasePath();
  const path = `${basePath}/portfolio`.replace(/\/+/g, '/');
  return cleanHash ? `${origin}${path}#${encodeURIComponent(cleanHash)}` : `${origin}${path}`;
};

/**
 * Verifies a share URL is a safe public webpage link and never a Supabase Storage URL
 * or a URL carrying a signed token parameter.
 */
export const isSafePublicShareUrl = (url: string): boolean => {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const lowerHost = parsed.host.toLowerCase();
    const lowerPath = parsed.pathname.toLowerCase();
    if (lowerHost.includes('supabase.co') && lowerPath.includes('/storage/')) return false;
    if (parsed.searchParams.has('token')) return false;
    return true;
  } catch {
    return false;
  }
};

