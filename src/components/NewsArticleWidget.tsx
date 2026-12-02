'use client';

import { useEffect, useState } from 'react';

interface Article {
  title: string;
  content: string;
  url: string;
  thumbnail: string;
  source?: string;
}

const getSafeThumbnail = (raw: string): string => {
  try {
    const u = new URL(raw);
    const id = u.searchParams.get('id');
    if (id && (u.hostname.includes('bing') || u.pathname.includes('/th'))) {
      return `${u.origin}${u.pathname}?id=${id}`;
    }
    return raw;
  } catch {
    return raw;
  }
};

const NewsArticleWidget = () => {
  const [article, setArticle] = useState<Article | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch('/api/discover?mode=preview')
      .then((res) => {
        if (!res.ok) throw new Error('News feed unavailable');
        return res.json();
      })
      .then((data) => {
        const articles = data.blogs || [];
        if (articles.length > 0) {
          setArticle(articles[0]);
        }
        setLoading(false);
      })
      .catch(() => {
        setError(true);
        setLoading(false);
      });
  }, []);

  if (!loading && !error && !article) return null;

  return (
    <div className="bg-white dark:bg-[#303030] rounded-xl border border-light-200 dark:border-dark-200 hover:border-light-300 dark:hover:border-dark-300 transition-all duration-150 flex flex-row items-stretch w-full h-[88px] overflow-hidden">
      {loading ? (
        <div className="animate-pulse flex flex-row items-stretch w-full h-full">
          <div className="w-[88px] shrink-0 h-full bg-light-200 dark:bg-dark-200" />
          <div className="flex flex-col justify-center flex-1 px-3.5 py-2 gap-2">
            <div className="h-3.5 w-4/5 rounded bg-light-200 dark:bg-dark-200" />
            <div className="h-3 w-3/5 rounded bg-light-200 dark:bg-dark-200" />
          </div>
        </div>
      ) : error ? (
        <div className="flex items-center justify-center w-full text-xs text-pplx-muted-light dark:text-pplx-muted-dark px-3">
          Discover stories unavailable
        </div>
      ) : article ? (
        <a
          href={`/?q=${encodeURIComponent(`Summary: ${article.url}`)}`}
          className="flex flex-row items-stretch w-full h-full group"
        >
          {article.thumbnail && (
            <div className="relative w-[88px] shrink-0 h-full overflow-hidden bg-light-secondary dark:bg-dark-200">
              <img
                className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-300"
                src={getSafeThumbnail(article.thumbnail)}
                alt=""
              />
            </div>
          )}
          <div className="flex flex-col justify-between flex-1 px-3.5 py-2 min-w-0">
            <div className="font-medium text-[12.5px] text-pplx-ink dark:text-pplx-offwhite leading-snug line-clamp-2 group-hover:text-pplx-teal dark:group-hover:text-pplx-cyan transition-colors">
              {article.title}
            </div>
            <div className="flex items-center justify-between gap-2 text-[11px] text-pplx-muted-light dark:text-pplx-muted-dark">
              <span className="truncate">
                {article.source ||
                  (() => {
                    try {
                      return new URL(article.url).hostname.replace(
                        /^www\./,
                        '',
                      );
                    } catch {
                      return 'Discover';
                    }
                  })()}
              </span>
              <span className="text-pplx-teal dark:text-pplx-cyan shrink-0">
                Discover
              </span>
            </div>
          </div>
        </a>
      ) : null}
    </div>
  );
};

export default NewsArticleWidget;
