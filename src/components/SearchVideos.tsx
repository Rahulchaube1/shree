'use client';

import { accountStorage } from '@/lib/account/browser';
/* eslint-disable @next/next/no-img-element */
import { PlayCircle, PlusIcon, VideoIcon } from '@/components/brand/Icons';
import { useRef, useState } from 'react';
import Lightbox, { GenericSlide, VideoSlide } from 'yet-another-react-lightbox';
import 'yet-another-react-lightbox/styles.css';

type Video = {
  url: string;
  img_src: string;
  title: string;
  iframe_src: string;
};

declare module 'yet-another-react-lightbox' {
  export interface VideoSlide extends GenericSlide {
    type: 'video-slide';
    src: string;
    iframe_src: string;
  }

  interface SlideTypes {
    'video-slide': VideoSlide;
  }
}

const SearchVideos = ({
  query,
  chatHistory,
  messageId,
}: {
  query: string;
  chatHistory: [string, string][];
  messageId: string;
}) => {
  const [videos, setVideos] = useState<Video[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [slides, setSlides] = useState<VideoSlide[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const videoRefs = useRef<(HTMLIFrameElement | null)[]>([]);

  return (
    <>
      {!loading && videos === null && (
        <button
          id={`search-videos-${messageId}`}
          type="button"
          onClick={async () => {
            setLoading(true);
            try {
              const chatModelProvider = accountStorage.getItem(
                'chatModelProviderId',
              );
              const chatModel = accountStorage.getItem('chatModelKey');

              const res = await fetch(`/api/videos`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  query: query,
                  chatHistory: chatHistory,
                  chatModel: {
                    providerId: chatModelProvider,
                    key: chatModel,
                  },
                }),
              });

              const data = await res.json();
              const fetched = data.videos ?? [];
              setVideos(fetched);
              setSlides(
                fetched.map((video: Video) => ({
                  type: 'video-slide',
                  iframe_src: video.iframe_src,
                  src: video.img_src,
                })),
              );
            } catch {
              setVideos([]);
            } finally {
              setLoading(false);
            }
          }}
          className="border border-light-200 dark:border-dark-200 bg-white dark:bg-[#303030] hover:bg-light-secondary dark:hover:bg-[#383838] hover:border-light-300 dark:hover:border-dark-300 active:scale-[0.99] duration-150 transition px-3.5 py-2.5 flex flex-row items-center justify-between rounded-xl text-pplx-ink dark:text-pplx-offwhite text-[13px] font-medium w-full"
        >
          <div className="flex flex-row items-center gap-2">
            <VideoIcon
              size={15.5}
              className="text-pplx-muted-light dark:text-pplx-muted-dark"
            />
            <span>Search Videos</span>
          </div>
          <PlusIcon
            className="text-pplx-teal dark:text-pplx-cyan"
            size={15.5}
          />
        </button>
      )}
      {loading && (
        <div className="grid grid-cols-2 gap-2 w-full">
          {[...Array(2)].map((_, i) => (
            <div
              key={i}
              className="bg-light-secondary dark:bg-[#303030] h-24 w-full rounded-xl animate-pulse aspect-video border border-light-200 dark:border-dark-200"
            />
          ))}
        </div>
      )}
      {videos !== null && videos.length > 0 && (
        <div className="w-full space-y-2">
          <div className="grid grid-cols-2 gap-2">
            {(videos.length > 4 ? videos.slice(0, 3) : videos).map(
              (video, i) => (
                <div
                  key={i}
                  onClick={() => {
                    setOpen(true);
                    setSlides([
                      slides[i],
                      ...slides.slice(0, i),
                      ...slides.slice(i + 1),
                    ]);
                  }}
                  className="group relative aspect-video overflow-hidden rounded-xl border border-light-200 dark:border-dark-200 cursor-pointer"
                >
                  <img
                    src={video.img_src}
                    alt={video.title}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                  <div className="absolute bottom-1.5 right-1.5 bg-black/75 backdrop-blur-sm text-white px-1.5 py-0.5 flex flex-row items-center gap-1 rounded-md">
                    <PlayCircle size={12} className="text-pplx-cyan" />
                    <span className="text-[10.5px] font-medium">Video</span>
                  </div>
                </div>
              ),
            )}
            {videos.length > 4 && (
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="bg-white dark:bg-[#303030] hover:bg-light-secondary dark:hover:bg-[#383838] border border-light-200 dark:border-dark-200 transition duration-150 aspect-video w-full rounded-xl flex flex-col justify-between p-2.5 text-left"
              >
                <div className="flex flex-row items-center gap-1">
                  {videos.slice(3, 6).map((video, i) => (
                    <img
                      key={i}
                      src={video.img_src}
                      alt={video.title}
                      className="h-5 w-7 rounded object-cover"
                    />
                  ))}
                </div>
                <p className="text-pplx-muted-light dark:text-pplx-muted-dark text-[11.5px] font-medium">
                  View {videos.length - 3} more
                </p>
              </button>
            )}
          </div>
          <Lightbox
            open={open}
            close={() => setOpen(false)}
            slides={slides}
            index={currentIndex}
            on={{
              view: ({ index }) => {
                const previousIframe = videoRefs.current[currentIndex];
                if (previousIframe?.contentWindow) {
                  previousIframe.contentWindow.postMessage(
                    '{"event":"command","func":"pauseVideo","args":""}',
                    '*',
                  );
                }
                setCurrentIndex(index);
              },
            }}
            render={{
              slide: ({ slide }) => {
                const index = slides.findIndex((s) => s === slide);
                return slide.type === 'video-slide' ? (
                  <div className="h-full w-full flex flex-row items-center justify-center">
                    <iframe
                      src={`${slide.iframe_src}${slide.iframe_src.includes('?') ? '&' : '?'}enablejsapi=1`}
                      ref={(el) => {
                        if (el) {
                          videoRefs.current[index] = el;
                        }
                      }}
                      className="aspect-video max-h-[95vh] w-[95vw] rounded-2xl md:w-[80vw]"
                      allowFullScreen
                      allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
                    />
                  </div>
                ) : null;
              },
            }}
          />
        </div>
      )}
    </>
  );
};

export default SearchVideos;
