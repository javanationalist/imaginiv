/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  BookOpen, 
  Search, 
  Calendar, 
  User, 
  ArrowRight, 
  FileText
} from 'lucide-react';
import { ArticleShell } from '../components/article/ArticleShell';
import { PageTitle } from '../components/common/PageTitle';
import { ArticleItem } from '../types';
import { SmartImage } from '../components/common/SmartImage';
import { articlesService } from '../services/articlesService';
import { ArticleListSkeleton } from '../components/articles/ArticleSkeleton';

export const ArticleListPage: React.FC = () => {
  const [articles, setArticles] = useState<ArticleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    // Dynamic page title for SEO
    document.title = 'Articles & Publications - Imaginiv';

    let isMounted = true;
    const fetchArticles = async () => {
      try {
        setLoading(true);
        const data = await articlesService.getPublishedArticles();
        if (isMounted) setArticles(data);
      } catch (err) {
        console.error('Failed to load published articles:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchArticles();

    const unsubscribe = articlesService.subscribeToArticlesChanges((all) => {
      if (isMounted) {
        setArticles(all.filter((a) => a.is_published));
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  const filteredArticles = articles.filter((art) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      art.title.toLowerCase().includes(q) ||
      (art.excerpt && art.excerpt.toLowerCase().includes(q)) ||
      (art.author && art.author.toLowerCase().includes(q)) ||
      art.content.toLowerCase().includes(q)
    );
  });

  const formatDate = (isoString?: string | null) => {
    if (!isoString) return 'Recent Editorial';
    try {
      return new Date(isoString).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch (_) {
      return 'Recent';
    }
  };

  return (
    <ArticleShell className="px-4 sm:px-6 lg:px-8 xl:px-10 py-6 sm:py-8">
      {/* 1. Page Header Plaque (Plank hidden per user request) */}
      <PageTitle
        title="Article"
        hidePlank
      />

      {/* 2. Search & Filter Bar */}
      <div className="motion-reveal mb-8 mt-2 flex flex-col sm:flex-row items-center justify-between gap-4 p-3 sm:p-4 rounded-xl bg-[#FBF6EA] border border-[rgba(74,50,34,0.18)]">
        <div className="relative w-full sm:max-w-md">
          <Search className="w-4 h-4 text-[#6B5645] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search articles, tenets, or authors..."
            className="w-full pl-10 pr-4 py-2 rounded-lg border border-[rgba(74,50,34,0.22)] bg-[#F4ECDD] text-[#2B1D13] text-sm placeholder-[#6B5645] focus:outline-none focus:ring-2 focus:ring-[#2B1D13] focus:border-transparent transition-all"
          />
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto text-xs font-semibold text-[#6B5645]">
          <span>{filteredArticles.length} {filteredArticles.length === 1 ? 'Article' : 'Articles'}</span>
        </div>
      </div>

      {/* 3. Articles Grid / Loading / Empty States */}
      {loading ? (
        <ArticleListSkeleton count={4} />
      ) : filteredArticles.length === 0 ? (
        <div className="p-8 sm:p-12 text-center bg-[#FBF6EA] rounded-2xl border border-[rgba(74,50,34,0.18)] my-6">
          <FileText className="w-12 h-12 text-[#6B5645]/60 mx-auto mb-3" />
          <h3 className="font-display font-serif text-xl text-[#2B1D13]">No Articles Found</h3>
          <p className="text-xs sm:text-sm text-[#6B5645] font-medium mt-1.5 max-w-md mx-auto leading-relaxed">
            {searchQuery
              ? `No articles matched "${searchQuery}". Try searching for another keyword or clear the search filter.`
              : 'New editorial essays and lectures will be published soon from the atelier.'}
          </p>
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="mt-4 px-4 py-2 rounded-lg bg-[#4A3222] text-[#F4ECDD] text-xs font-semibold hover:bg-[#381E0A] transition-colors cursor-pointer"
            >
              Clear Search Filter
            </button>
          )}
        </div>
      ) : (
        <div className="motion-reveal motion-delay-1 space-y-6">
          {/* Featured First Article (when present) */}
          {filteredArticles.length > 0 && (() => {
            const featured = filteredArticles[0];
            const hasCover = Boolean(featured.cover_image_url);

            return (
              <article
                key={featured.id}
                className="article-card group rounded-2xl bg-[#FBF6EA] border border-[rgba(74,50,34,0.18)] hover:shadow-[0_6px_18px_rgba(43,29,19,0.10)] transition-all duration-200 overflow-hidden"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
                  <div className="lg:col-span-7 relative bg-[#2A1608] overflow-hidden min-h-[240px] sm:min-h-[300px]">
                    {hasCover ? (
                      <SmartImage
                        src={featured.cover_image_url!}
                        alt={featured.title}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                        loading="eager"
                        allowRetry
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-[#EBE0CB] text-[#6B5645]">
                        <BookOpen className="w-10 h-10 mb-2 opacity-70" />
                        <span className="text-xs font-semibold uppercase tracking-wider">Imaginiv Publication</span>
                      </div>
                    )}
                  </div>

                  <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between">
                    <div>
                      {/* Quiet Unboxed Meta Line */}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-[#6B5645] mb-2.5">
                        <span className="text-[#A34A1A] font-bold uppercase tracking-wider text-[11px]">Featured Editorial</span>
                        <span aria-hidden="true" className="opacity-40">·</span>
                        <span>{featured.author || 'Imaginiv'}</span>
                        <span aria-hidden="true" className="opacity-40">·</span>
                        <span>{formatDate(featured.published_at || featured.created_at)}</span>
                      </div>

                      {/* Title */}
                      <h3 className="font-display font-serif text-2xl sm:text-3xl text-[#2B1D13] group-hover:text-[#A34A1A] transition-colors leading-snug mb-3">
                        <Link to={`/article/${featured.slug}`}>
                          {featured.title}
                        </Link>
                      </h3>

                      {/* Excerpt */}
                      <p className="text-sm text-[#6B5645] font-normal leading-relaxed line-clamp-3 sm:line-clamp-4">
                        {featured.excerpt || featured.content.substring(0, 180) + '...'}
                      </p>
                    </div>

                    <div className="pt-5 mt-4 border-t border-[rgba(74,50,34,0.12)]">
                      <Link
                        to={`/article/${featured.slug}`}
                        className="inline-flex items-center gap-2 text-sm font-semibold text-[#A34A1A] hover:text-[#7A2E0B] group-hover:translate-x-1 transition-all"
                      >
                        <span>Read Article</span>
                        <ArrowRight className="w-4 h-4 stroke-[2.2]" />
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            );
          })()}

          {/* Remaining Articles in clean multi-column grid */}
          {filteredArticles.length > 1 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pt-2">
              {filteredArticles.slice(1).map((article) => {
                const hasCover = Boolean(article.cover_image_url);

                return (
                  <article
                    key={article.id}
                    className="article-card group flex flex-col justify-between rounded-2xl bg-[#FBF6EA] border border-[rgba(74,50,34,0.18)] hover:shadow-[0_6px_18px_rgba(43,29,19,0.10)] transition-all duration-200 overflow-hidden"
                  >
                    <div>
                      {/* Article Cover Image Container */}
                      <div className="relative w-full aspect-[16/10] bg-[#2A1608] overflow-hidden">
                        {hasCover ? (
                          <SmartImage
                            src={article.cover_image_url!}
                            alt={article.title}
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                            loading="lazy"
                            allowRetry
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center bg-[#EBE0CB] text-[#6B5645]">
                            <BookOpen className="w-8 h-8 mb-1.5 opacity-70" />
                            <span className="text-[11px] font-semibold tracking-wide">Imaginiv Publication</span>
                          </div>
                        )}
                      </div>

                      {/* Body Content */}
                      <div className="p-5">
                        {/* Author & Publication Date Bar */}
                        <div className="flex flex-wrap items-center gap-x-2 text-xs font-semibold text-[#6B5645] mb-2">
                          <span className="truncate max-w-[140px]">{article.author || 'Imaginiv'}</span>
                          <span aria-hidden="true" className="opacity-40">·</span>
                          <span>{formatDate(article.published_at || article.created_at)}</span>
                        </div>

                        {/* Title */}
                        <h3 className="font-display font-serif text-lg sm:text-xl text-[#2B1D13] group-hover:text-[#A34A1A] transition-colors leading-snug line-clamp-2 mb-2">
                          <Link to={`/article/${article.slug}`}>
                            {article.title}
                          </Link>
                        </h3>

                        {/* Excerpt */}
                        <p className="text-xs sm:text-sm text-[#6B5645] font-normal leading-relaxed line-clamp-3">
                          {article.excerpt || article.content.substring(0, 140) + '...'}
                        </p>
                      </div>
                    </div>

                    {/* Card Footer Link */}
                    <div className="p-5 pt-0">
                      <Link
                        to={`/article/${article.slug}`}
                        className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#A34A1A] hover:text-[#7A2E0B] group-hover:translate-x-1 transition-all"
                      >
                        <span>Read Article</span>
                        <ArrowRight className="w-4 h-4 stroke-[2.2]" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </ArticleShell>
  );
};
