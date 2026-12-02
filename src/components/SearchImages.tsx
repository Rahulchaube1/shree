'use client';

import { accountStorage } from '@/lib/account/browser';
/* eslint-disable @next/next/no-img-element */
import { ImagesIcon, PlusIcon } from '@/components/brand/Icons';
import { useState } from 'react';
import Lightbox from 'yet-another-react-lightbox';
import 'yet-another-react-lightbox/styles.css';

type Image = {
  url: string;
  img_src: string;
  title: string;
};

const SearchImages = ({
  query,
  chatHistory,
  messageId,
}: {
  query: string;
  chatHistory: [string, string][];
  messageId: string;
}) => {
  const [images, setImages] = useState<Image[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [slides, setSlides] = useState<any[]>([]);

  return (
    <>
      {!loading && images === null && (
        <button
          id={`search-images-${messageId}`}
          type="button"
          onClick={async () => {
            setLoading(true);
            try {
              const chatModelProvider = accountStorage.getItem(
                'chatModelProviderId',
              );
              const chatModel = accountStorage.getItem('chatModelKey');

              const res = await fetch(`/api/images`, {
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
              const fetched = data.images ?? [];
              setImages(fetched);
              setSlides(
                fetched.map((image: Image) => ({
                  src: image.img_src,
                })),
              );
            } catch {
              setImages([]);
            } finally {
              setLoading(false);
            }
          }}
          className="border border-light-200 dark:border-dark-200 bg-white dark:bg-[#303030] hover:bg-light-secondary dark:hover:bg-[#383838] hover:border-light-300 dark:hover:border-dark-300 active:scale-[0.99] duration-150 transition px-3.5 py-2.5 flex flex-row items-center justify-between rounded-xl text-pplx-ink dark:text-pplx-offwhite text-[13px] font-medium w-full"
        >
          <div className="flex flex-row items-center gap-2">
            <ImagesIcon
              size={15.5}
              className="text-pplx-muted-light dark:text-pplx-muted-dark"
            />
            <span>Search Images</span>
          </div>
          <PlusIcon
            className="text-pplx-teal dark:text-pplx-cyan"
            size={15.5}
          />
        </button>
      )}
      {loading && (
        <div className="grid grid-cols-2 gap-2 w-full">
          {[...Array(4)].map((_, i) => (
            <div
              key={i}
              className="bg-light-secondary dark:bg-[#303030] h-24 w-full rounded-xl animate-pulse aspect-video border border-light-200 dark:border-dark-200"
            />
          ))}
        </div>
      )}
      {images !== null && images.length > 0 && (
        <div className="w-full space-y-2">
          <div className="grid grid-cols-2 gap-2">
            {(images.length > 4 ? images.slice(0, 3) : images).map(
              (image, i) => (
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
                  className="group relative aspect-video overflow-hidden rounded-xl border border-light-200 dark:border-dark-200 bg-light-secondary dark:bg-[#303030] cursor-zoom-in"
                >
                  <img
                    src={image.img_src}
                    alt={image.title}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                </div>
              ),
            )}
            {images.length > 4 && (
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="bg-white dark:bg-[#303030] hover:bg-light-secondary dark:hover:bg-[#383838] border border-light-200 dark:border-dark-200 transition duration-150 aspect-video w-full rounded-xl flex flex-col justify-between p-2.5 text-left"
              >
                <div className="flex flex-row items-center gap-1">
                  {images.slice(3, 6).map((image, i) => (
                    <img
                      key={i}
                      src={image.img_src}
                      alt={image.title}
                      className="h-5 w-7 rounded object-cover"
                    />
                  ))}
                </div>
                <p className="text-pplx-muted-light dark:text-pplx-muted-dark text-[11.5px] font-medium">
                  View {images.length - 3} more
                </p>
              </button>
            )}
          </div>
          <Lightbox open={open} close={() => setOpen(false)} slides={slides} />
        </div>
      )}
    </>
  );
};

export default SearchImages;
