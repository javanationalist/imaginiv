/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface DirectoryItem {
  id: string;
  name: string;
  route: string;
  badge?: string;
  description: string;
  iconName: string;
  colorScheme: 'wood' | 'green' | 'blue' | 'parchment' | 'amber';
}

export interface NavLinkItem {
  name: string;
  route: string;
  badge?: string;
}

export interface VillageUser {
  id: string;
  email: string;
  role: 'admin' | 'editor';
  name?: string;
}

export interface CMSProject {
  id: string;
  title: string;
  category: string;
  status: 'draft' | 'published';
  createdAt: string;
}

export interface CMSPortfolioItem {
  id: string;
  title: string;
  mediaType: string;
  featured: boolean;
  createdAt: string;
}

export interface CMSTeamMember {
  id: string;
  name: string;
  role: string;
  active: boolean;
}

export interface InfraMessage {
  id: string;
  sender: 'user' | 'infra';
  text: string;
  timestamp: string;
}

export interface PageVisibilityRecord {
  id: string;
  label: string;
  is_visible: boolean;
  updated_at?: string;
  route?: string;
}

export interface BannerItem {
  id: string;
  image_url: string;
  storage_path: string;
  caption?: string | null;
  sort_order: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface ArticleItem {
  id: string;
  title: string;
  slug: string;
  category?: string | null;
  excerpt?: string | null;
  content: string;
  cover_image_url?: string | null;
  cover_image_path?: string | null;
  author?: string | null;
  is_published: boolean;
  published_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export type SocialPlatform =
  | 'Email'
  | 'LinkedIn'
  | 'Instagram'
  | 'YouTube'
  | 'TikTok'
  | 'Website'
  | 'Pinterest'
  | 'X'
  | 'Threads'
  | 'Lainnya';

export interface MemberSocialLink {
  platform: SocialPlatform;
  value_or_url: string;
}

export interface ImaginersPageData {
  title: string;
  description: string;
  updated_at?: string;
}

export interface ImaginersMember {
  id: string;
  name: string;
  nim?: string | null;
  photo_url: string;
  picture_url?: string;
  photo_path?: string | null;
  picture_path?: string | null;
  role: string;
  social_media: MemberSocialLink[];
  display_order: number;
  created_at?: string;
  updated_at?: string;
}

export type StorageBucketAccessMode = 'public' | 'private' | 'unknown';

export interface StorageBucketSummary {
  id: string;
  name: string;
  isPublic: boolean | null;
  accessMode: StorageBucketAccessMode;
  fileSizeLimit: number | null;
  allowedMimeTypes: string[] | null;
  createdAt: string | null;
  updatedAt: string | null;
  source: 'api' | 'verified_project_bucket' | 'manual';
}

export interface StorageObjectEntry {
  kind: 'folder' | 'file';
  id: string | null;
  name: string;
  fullPath: string;
  mimeType: string;
  extension: string;
  sizeBytes: number | null;
  createdAt: string | null;
  updatedAt: string | null;
  lastAccessedAt: string | null;
  cacheControl: string | null;
  eTag: string | null;
  rawMetadata: Record<string, unknown> | null;
  isImage: boolean;
}

export type StorageSortField = 'name' | 'updated_at' | 'size';
export type StorageSortOrder = 'asc' | 'desc';
export type StorageFileCategoryFilter = 'all' | 'folders' | 'images' | 'documents';

export interface SocialImpactGlanceItem {
  id: string;
  label: string;
  value: string;
}

export interface SocialImpactTextItem {
  id: string;
  text: string;
}

export interface SocialImpactStageItem {
  id: string;
  stage: string;
  plan: string;
}

export interface SocialImpactOutcomeItem {
  id: string;
  label: string;
  text: string;
}

export interface SocialImpactContent {
  header: {
    title: string;
    subtitle: string;
    proposed_label: string;
    notice: string;
  };
  glance: {
    label: string;
    items: SocialImpactGlanceItem[];
  };
  commitment: {
    heading: string;
    body: string;
  };
  program: {
    heading: string;
    name: string;
    background_label: string;
    background: string;
    problems_label: string;
    problems: SocialImpactTextItem[];
  };
  objectives: {
    heading: string;
    objectives_label: string;
    objectives: SocialImpactTextItem[];
    beneficiaries_label: string;
    beneficiaries: string;
    planned_size_label: string;
    planned_size: string;
  };
  activities: {
    heading: string;
    format: string;
    stages: SocialImpactStageItem[];
    facilitator_note: string;
  };
  impact: {
    heading: string;
    items: SocialImpactOutcomeItem[];
  };
  sdgs: {
    heading: string;
    badge: string;
    explanation: string;
  };
  sustainability: {
    heading: string;
    items: SocialImpactTextItem[];
    partnership_note: string;
  };
}

export type PortfolioSubtitleStatus = 'available' | 'unavailable' | 'checking' | 'error';
export type PortfolioPlaybackStatus = 'playable' | 'unavailable' | 'checking' | 'unknown';
export type PortfolioLayoutVariant = 'text-first' | 'video-first';

export interface PortfolioProjectRecord {
  id: string;
  project_name: string;
  section_name: string;
  url_hash: string;
  description: string;
  video_file_label: string;
  video_url: string;
  storage_bucket: string;
  storage_object_path: string;
  expected_ratio: string;
  aspect_label: string;
  concept_link: string;
  video_duration_seconds: number | null;
  video_format: string;
  subtitle_file_name: string | null;
  subtitle_storage_path: string | null;
  subtitle_url: string | null;
  subtitle_language: string;
  subtitle_format: string;
  subtitle_status: PortfolioSubtitleStatus;
  poster_url: string | null;
  poster_storage_path: string | null;
  playback_status: PortfolioPlaybackStatus;
  display_order: number;
  is_visible: boolean;
  layout_variant: PortfolioLayoutVariant;
  created_at?: string;
  updated_at?: string;
}

