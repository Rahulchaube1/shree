/* eslint-disable @next/next/no-img-element */
import { Discover } from '@/app/discover/page';
import Link from 'next/link';
import { ArrowUpRight } from '@/components/brand/Icons';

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

const MajorNewsCard = ({
  item,
  isLeft = true,
}: {
  item: Discover;
  isLeft?: boolean;
}) => {
  const domain = getDomain(item.url);

  const imagePanel = (
    <div className="relative w-[360px] xl:w-[400px] shrink-0 overflow-hidden bg-light-secondary dark:bg-dark-200">
      <img
        className="object-cover w-full h-full group-hover:scale-[1.03] transition-transform duration-500"
        src={getSafeThumbnail(item.thumbnail)}
        alt={item.title}
      />
    </div>
  );

  const textPanel = (
    <div className="flex flex-col justify-between flex-1 p-6 min-w-0">
      <div>
        <h2 className="text-[28px] font-normal mb-3 leading-[1.2] line-clamp-3 text-pplx-ink dark:text-pplx-offwhite group-hover:text-pplx-teal dark:group-hover:text-pplx-cyan transition-colors font-serif">
          {item.title}
        </h2>
        <p className="text-pplx-muted-light dark:text-pplx-muted-dark text-[14.5px] leading-relaxed line-clamp-3">
          {item.content}
        </p>
      </div>

      <div className="flex items-center justify-between pt-4 mt-4 border-t border-light-200/70 dark:border-dark-200/70">
        <div className="flex items-center gap-2 min-w-0">
          {domain && (
            <img
              src={`https://s2.googleusercontent.com/s2/favicons?domain_url=${item.url}`}
              alt=""
              width={16}
              height={16}
              className="w-4 h-4 rounded-full shrink-0"
            />
          )}
          <span className="text-[12px] font-medium text-pplx-muted-light dark:text-pplx-muted-dark truncate">
            {item.source || domain}
          </span>
        </div>
        <span className="inline-flex items-center gap-1 text-[12px] font-medium text-pplx-teal dark:text-pplx-cyan">
          <span>Ask Qknows</span>
          <ArrowUpRight size={13} />
        </span>
      </div>
    </div>
  );

  return (
    <Link
      href={`/?q=${encodeURIComponent(`Summary: ${item.url}`)}`}
      className="w-full group flex flex-row items-stretch min-h-[256px] rounded-2xl overflow-hidden bg-white dark:bg-[#303030] border border-light-200 dark:border-dark-200 hover:border-light-300 dark:hover:border-dark-300 transition-all duration-200"
    >
      {isLeft ? (
        <>
          {imagePanel}
          {textPanel}
        </>
      ) : (
        <>
          {textPanel}
          {imagePanel}
        </>
      )}
    </Link>
  );
};

export default MajorNewsCard;
