/* eslint-disable @next/next/no-img-element */
import { Discover } from '@/app/discover/page';
import Link from 'next/link';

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

const getDomain = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};

const SmallNewsCard = ({ item }: { item: Discover }) => {
  const domain = getDomain(item.url);

  return (
    <Link
      href={`/?q=${encodeURIComponent(`Summary: ${item.url}`)}`}
      className="rounded-2xl overflow-hidden bg-white dark:bg-[#303030] border border-light-200 dark:border-dark-200 hover:border-light-300 dark:hover:border-dark-300 transition-all duration-200 group flex flex-col"
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-light-secondary dark:bg-dark-200">
        <img
          className="object-cover w-full h-full group-hover:scale-[1.04] transition-transform duration-300"
          src={getSafeThumbnail(item.thumbnail)}
          alt={item.title}
        />
      </div>
      <div className="p-4 flex flex-col justify-between flex-1 gap-3">
        <div>
          <h3 className="font-medium text-[15px] text-pplx-ink dark:text-pplx-offwhite mb-1.5 leading-snug line-clamp-2 group-hover:text-pplx-teal dark:group-hover:text-pplx-cyan transition-colors">
            {item.title}
          </h3>
          <p className="text-pplx-muted-light dark:text-pplx-muted-dark text-[12.5px] leading-relaxed line-clamp-2">
            {item.content}
          </p>
        </div>

        <div className="flex items-center gap-2 pt-2 border-t border-light-200/70 dark:border-dark-200/70">
          {domain && (
            <img
              src={`https://s2.googleusercontent.com/s2/favicons?domain_url=${item.url}`}
              alt=""
              width={14}
              height={14}
              className="w-3.5 h-3.5 rounded-full shrink-0"
            />
          )}
          <span className="text-[11.5px] text-pplx-muted-light dark:text-pplx-muted-dark truncate">
            {item.source || domain}
          </span>
        </div>
      </div>
    </Link>
  );
};

export default SmallNewsCard;
