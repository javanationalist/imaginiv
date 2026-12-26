/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { parseArticleContent, ArticleInlineImageData, normalizePlaceholder } from '../../utils/articleImageUtils';
import { SmartImage } from '../common/SmartImage';

interface MarkdownContentProps {
  content: string;
  inlineImages?: ArticleInlineImageData[];
  className?: string;
}

/**
 * Renders a responsive inline image with an optional centered caption.
 * Placed exactly at the sequential position of its corresponding [Gambar XX] placeholder.
 */
export const ArticleInlineFigure: React.FC<{ url: string; title?: string }> = ({ url, title }) => {
  return (
    <figure className="my-6 sm:my-8 flex flex-col items-center w-full">
      <div className="w-full max-w-full overflow-hidden rounded-xl border border-[rgba(74,50,34,0.18)] bg-[#EFE6D5]">
        <SmartImage
          src={url}
          alt={title || 'Article illustration'}
          loading="lazy"
          errorVariant="inline"
          allowRetry
          className="w-full h-auto max-h-[560px] object-cover sm:object-contain mx-auto block"
          style={{ maxWidth: '100%' }}
        />
      </div>
      {title && title.trim() ? (
        <figcaption className="mt-2 text-center text-xs sm:text-sm font-sans font-medium text-[#6B5645] italic px-4 max-w-xl">
          {title.trim()}
        </figcaption>
      ) : null}
    </figure>
  );
};

export const MarkdownContent: React.FC<MarkdownContentProps> = ({
  content,
  inlineImages,
  className = '',
}) => {
  if (!content) return null;

  // Extract clean body text and associated images metadata
  const { bodyText, images: parsedImages } = parseArticleContent(content);

  // Combine with any provided inlineImages
  const allImages = [...parsedImages];
  if (inlineImages && Array.isArray(inlineImages)) {
    inlineImages.forEach((img) => {
      const canonical = normalizePlaceholder(img.placeholder).toLowerCase();
      const existingIdx = allImages.findIndex(
        (e) => normalizePlaceholder(e.placeholder).toLowerCase() === canonical
      );
      if (existingIdx !== -1) {
        allImages[existingIdx] = { ...allImages[existingIdx], ...img };
      } else {
        allImages.push(img);
      }
    });
  }

  // Map placeholders [Gambar 01], [Gambar 02], etc. to their image data
  const imagesMap = new Map<string, ArticleInlineImageData>();
  allImages.forEach((img) => {
    const canonical = normalizePlaceholder(img.placeholder).toLowerCase();
    imagesMap.set(canonical, img);
    imagesMap.set(img.placeholder.toLowerCase(), img);
    imagesMap.set(img.id.toLowerCase(), img);
  });

  // Split content into paragraph/block chunks
  const blocks = bodyText.split(/\n\s*\n/);

  return (
    <div className={`space-y-5 text-[#2B1D13] leading-relaxed text-base sm:text-lg font-sans ${className}`}>
      {blocks.map((block, idx) => {
        const trimmed = block.trim();
        if (!trimmed) return null;

        // 1. Standalone Image Placeholder: [Gambar 01], [Gambar 02], etc.
        const standalonePlaceholder = trimmed.match(/^\[(?:gambar\s*|image\s*)(\d+)\]$/i);
        if (standalonePlaceholder) {
          const canonical = normalizePlaceholder(trimmed).toLowerCase();
          const imgData = imagesMap.get(canonical) || imagesMap.get(trimmed.toLowerCase());
          const url = imgData?.image_url || imgData?.url;
          const title = imgData?.image_title !== undefined ? imgData?.image_title : imgData?.title;

          if (url) {
            return (
              <ArticleInlineFigure
                key={idx}
                url={url}
                title={title}
              />
            );
          }
          // Do not display raw placeholders to readers
          return null;
        }

        // 2. Heading 1 (# ...)
        if (trimmed.startsWith('# ')) {
          return (
            <h1 key={idx} className="font-display font-serif text-2xl sm:text-3xl text-[#2B1D13] pt-5 pb-1.5 border-b border-[rgba(74,50,34,0.18)]">
              {trimmed.substring(2)}
            </h1>
          );
        }

        // 3. Heading 2 (## ...)
        if (trimmed.startsWith('## ')) {
          return (
            <h2 key={idx} className="font-display font-serif text-xl sm:text-2xl text-[#2B1D13] pt-4 pb-1 border-b border-[rgba(74,50,34,0.12)]">
              {trimmed.substring(3)}
            </h2>
          );
        }

        // 4. Heading 3 (### ...)
        if (trimmed.startsWith('### ')) {
          return (
            <h3 key={idx} className="font-display font-serif text-lg sm:text-xl text-[#4A3222] pt-3">
              {trimmed.substring(4)}
            </h3>
          );
        }

        // 5. Blockquote (> ...)
        if (trimmed.startsWith('> ')) {
          const quoteLines = trimmed.split('\n').map(l => l.replace(/^>\s?/, '')).join(' ');
          return (
            <blockquote key={idx} className="p-4 sm:p-5 rounded-xl bg-[#FBF6EA] border-l-2 border-[#4A3222] border-t border-r border-b border-[rgba(74,50,34,0.12)] italic text-[#2B1D13] font-serif my-4">
              <p className="text-base sm:text-lg font-normal leading-relaxed">{quoteLines}</p>
            </blockquote>
          );
        }

        // 6. Unordered list (* ... or - ...)
        if (trimmed.split('\n').every(l => l.trim().startsWith('* ') || l.trim().startsWith('- '))) {
          const items = trimmed.split('\n').map(l => l.trim().replace(/^[\*\-]\s+/, ''));
          return (
            <ul key={idx} className="space-y-2 pl-6 list-disc list-outside text-[#2B1D13] font-sans">
              {items.map((item, itemIdx) => (
                <li key={itemIdx} className="leading-relaxed">
                  <InlineFormatted text={item} />
                </li>
              ))}
            </ul>
          );
        }

        // 7. Paragraph with embedded [Gambar XX] placeholders
        if (/\[(?:gambar\s*|image\s*)\d+\]/i.test(trimmed)) {
          const parts = trimmed.split(/(\[(?:gambar\s*|image\s*)\d+\])/gi);
          return (
            <React.Fragment key={idx}>
              {parts.map((part, pIdx) => {
                const pTrimmed = part.trim();
                if (!pTrimmed) return null;
                if (/^\[(?:gambar\s*|image\s*)\d+\]$/i.test(pTrimmed)) {
                  const canonical = normalizePlaceholder(pTrimmed).toLowerCase();
                  const imgData = imagesMap.get(canonical) || imagesMap.get(pTrimmed.toLowerCase());
                  const url = imgData?.image_url || imgData?.url;
                  const title = imgData?.image_title !== undefined ? imgData?.image_title : imgData?.title;

                  if (url) {
                    return (
                      <ArticleInlineFigure
                        key={`inline-img-${pIdx}`}
                        url={url}
                        title={title}
                      />
                    );
                  }
                  return null;
                }
                return (
                  <p key={`text-${pIdx}`} className="leading-relaxed font-sans text-[#2B1D13] text-base sm:text-lg">
                    <InlineFormatted text={part} />
                  </p>
                );
              })}
            </React.Fragment>
          );
        }

        // 8. Standard Paragraph
        return (
          <p key={idx} className="leading-relaxed font-sans text-[#2B1D13] text-base sm:text-lg">
            <InlineFormatted text={trimmed} />
          </p>
        );
      })}
    </div>
  );
};

// Simple inline parser for bold (**text**), italic (*text*), inline code (`code`), and links
const InlineFormatted: React.FC<{ text: string }> = ({ text }) => {
  // Regex to split on bold, italic, or code
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);

  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <strong key={i} className="font-semibold text-[#2B1D13]">
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (part.startsWith('*') && part.endsWith('*')) {
          return (
            <em key={i} className="italic text-[#2B1D13]">
              {part.slice(1, -1)}
            </em>
          );
        }
        if (part.startsWith('`') && part.endsWith('`')) {
          return (
            <code key={i} className="px-1.5 py-0.5 rounded bg-[#EBE0CB] text-[#2B1D13] font-mono text-xs sm:text-sm border border-[rgba(74,50,34,0.14)]">
              {part.slice(1, -1)}
            </code>
          );
        }
        return part;
      })}
    </>
  );
};
