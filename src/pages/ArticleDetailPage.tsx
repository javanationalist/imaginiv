/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { 
  Calendar, 
  User, 
  BookOpen, 
  Share2, 
  Check, 
  AlertCircle
} from 'lucide-react';
import { ArticleShell } from '../components/article/ArticleShell';
import { ArticleItem } from '../types';
import { SmartImage } from '../components/common/SmartImage';
import { articlesService } from '../services/articlesService';
import { authService } from '../services/authService';
import { MarkdownContent } from '../components/ui/MarkdownContent';
import { getArticleShareUrl } from '../utils/urlUtils';
import { updateArticleSeoMetadata, resetDefaultSeoMetadata } from '../utils/seoUtils';
import { ArticleDetailSkeleton } from '../components/articles/ArticleSkeleton';
import { ArticleReadingProgressBar } from '../components/articles/ArticleReadingProgressBar';

export const ArticleDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [article, setArticle] = useState<ArticleItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const currentUser = authService.getCurrentUser();
  const isAdmin = Boolean(currentUser);

  useEffect(() => {
    let isMounted = true;

    const fetchArticle = async () => {
      if (!slug) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const data = await articlesService.getArticleBySlug(slug, isAdmin);
        if (isMounted) {
          setArticle(data);
          if (data) {
            const canonicalUrl = getArticleShareUrl(data.slug);
            updateArticleSeoMetadata(data, canonicalUrl);
          }
        }
      } catch (err) {
        console.error('Failed to load article detail:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchArticle();

    return () => {
      isMounted = false;
      resetDefaultSeoMetadata();
    };
  }, [slug, isAdmin]);

  const handleCopyLink = async () => {
    const targetSlug = article?.slug || slug || '';
    const shareUrl = getArticleShareUrl(targetSlug);

    if (navigator.share) {
      try {
        await navigator.share({
          title: article?.title || 'Imaginiv Article',
          text: article?.excerpt || article?.title || 'Read this article on Imaginiv',
          url: shareUrl,
        });
        return;
      } catch (_) {
        // Fallback to clipboard copy if share dialog was dismissed
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (err) {
      console.error('Failed to copy link:', err);
    }
  };

  const formatDate = (isoString?: string | null) => {
    if (!isoString) return 'Recently Published';
    try {
      return new Date(isoString).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });
    } catch (_) {
      return 'Recent';
    }
  };

  // 1. SKELETON LOADING STATE
  if (loading) {
    return (
      <ArticleShell className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="max-w-4xl xl:max-w-5xl mx-auto w-full">
          <ArticleDetailSkeleton />
        </div>
      </ArticleShell>
    );
  }

  // 2. NOT FOUND BEHAVIOR
  if (!article) {
    return (
      <ArticleShell className="px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="py-12 sm:py-16 text-center max-w-xl mx-auto space-y-4 bg-[#FBF6EA] p-8 rounded-2xl border border-[rgba(74,50,34,0.18)]">
          <div className="w-14 h-14 rounded-xl bg-[#EBE0CB] border border-[rgba(74,50,34,0.18)] flex items-center justify-center text-[#A34A1A] mx-auto">
            <AlertCircle className="w-7 h-7" />
          </div>

          <h2 className="font-display font-serif text-2xl sm:text-3xl text-[#2B1D13]">
            Article Not Found
          </h2>

          <p className="text-sm text-[#6B5645] font-normal leading-relaxed">
            The article manuscript with slug <code className="px-1.5 py-0.5 rounded bg-[#EBE0CB] text-[#2B1D13] font-mono text-xs">{slug}</code> could not be located in our editorial archives, or it may currently be resting as an unpublished draft.
          </p>

          <div className="pt-4">
            <Link
              to="/article"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-[#4A3222] text-[#F4ECDD] text-sm font-semibold hover:bg-[#381E0A] transition-colors cursor-pointer"
            >
              <span>Back to All Articles</span>
            </Link>
          </div>
        </div>
      </ArticleShell>
    );
  }

  // 3. ARTICLE DETAIL DISPLAY
  return (
    <ArticleShell className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      {/* Subtle Stylized Reading Progress Bar */}
      <ArticleReadingProgressBar targetSelector="#article-manuscript" />

      <div className="max-w-4xl xl:max-w-5xl mx-auto w-full">
        {/* Top Back Navigation Bar */}
        <div className="flex items-center justify-between gap-3 pb-4 sm:pb-5 border-b border-[rgba(74,50,34,0.18)] mb-6 sm:mb-8 w-full">
          <Link
            to="/article"
            className="px-3.5 py-2 rounded-lg bg-[#FBF6EA] border border-[rgba(74,50,34,0.18)] hover:bg-[#F4ECDD] text-[#2B1D13] text-xs sm:text-sm font-semibold inline-flex items-center justify-center shrink-0 transition-colors"
          >
            <span>Back to Articles</span>
          </Link>

          <div className="flex items-center gap-2 shrink-0">
            {!article.is_published && (
              <span className="hidden sm:inline-block text-xs font-semibold text-[#A34A1A] bg-[#EBE0CB] px-2.5 py-1 rounded border border-[rgba(74,50,34,0.18)]">
                Draft Mode
              </span>
            )}

            <button
              type="button"
              onClick={handleCopyLink}
              className="px-3.5 py-2 rounded-lg bg-[#FBF6EA] border border-[rgba(74,50,34,0.18)] hover:bg-[#F4ECDD] text-[#2B1D13] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
              title="Copy article URL"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#4F6B2F]" />
                  <span className="text-[#4F6B2F] font-semibold">Link Copied!</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 text-[#6B5645]" />
                  <span>Share</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Main Article Document */}
        <article
          id="article-manuscript"
          className="max-w-4xl mx-auto"
        >
          <div className="space-y-3 mb-6">
            <h1 className="font-display font-serif text-3xl sm:text-4xl lg:text-5xl text-[#2B1D13] leading-tight tracking-tight">
              {article.title}
            </h1>

            {/* Author & Date Bar */}
            <div className="flex flex-wrap items-center gap-x-2 text-xs sm:text-sm text-[#6B5645] font-semibold pt-2 border-t border-[rgba(74,50,34,0.12)]">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-[#EBE0CB] text-[#4A3222] flex items-center justify-center font-bold text-xs">
                  <User className="w-3.5 h-3.5 stroke-[2.2]" />
                </div>
                <span className="text-[#2B1D13]">{article.author || 'Imaginiv'}</span>
              </div>

              <span aria-hidden="true" className="opacity-40">·</span>

              <div className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#6B5645]" />
                <span>{formatDate(article.published_at || article.created_at)}</span>
              </div>
            </div>
          </div>

          {/* Lead Excerpt Banner (if present) */}
          {article.excerpt && (
            <div className="p-4 sm:p-6 rounded-xl bg-[#FBF6EA] border-l-2 border-[#4A3222] border-t border-r border-b border-[rgba(74,50,34,0.14)] mb-8">
              <p className="text-base sm:text-lg font-serif italic text-[#2B1D13] leading-relaxed">
                &ldquo;{article.excerpt}&rdquo;
              </p>
            </div>
          )}

          {/* Hero Cover Image */}
          {article.cover_image_url && (
            <div className="mb-10 rounded-2xl overflow-hidden border border-[rgba(74,50,34,0.18)] shadow-[0_6px_18px_rgba(43,29,19,0.08)] bg-[#EFE6D5]">
              <SmartImage
                src={article.cover_image_url}
                alt={article.title}
                loading="eager"
                errorVariant="inline"
                allowRetry
                className="w-full max-h-[500px] object-cover object-center"
              />
            </div>
          )}

          {/* Rendered Article Markdown Content */}
          <div className="w-full">
            <MarkdownContent content={article.content} />
          </div>

          {/* Article Footer & Return CTA */}
          <div className="mt-12 pt-6 border-t border-[rgba(74,50,34,0.18)] flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-xs text-[#6B5645] font-semibold">
              Imaginiv Editorial · {article.slug}
            </div>

            <Link
              to="/article"
              className="px-5 py-2.5 rounded-lg bg-[#4A3222] text-[#F4ECDD] text-sm font-semibold hover:bg-[#381E0A] transition-colors cursor-pointer"
            >
              <span>Back to All Articles</span>
            </Link>
          </div>
        </article>
      </div>
  </ArticleShell>
);
};
