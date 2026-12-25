"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { SmartImage } from "@/components/shared/SmartImage";

interface ProductGalleryProps {
  productName: string;
  images: string[];
}

export function ProductGallery({ productName, images }: ProductGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  if (!images.length) return null;

  const activeImage = images[activeIndex] ?? images[0];
  const viewLabel = activeIndex === 0 ? "cover photo" : `alternate angle ${activeIndex}`;
  const selectPrevious = () => setActiveIndex((index) => (index - 1 + images.length) % images.length);
  const selectNext = () => setActiveIndex((index) => (index + 1) % images.length);

  return (
    <section aria-label={`${productName} photo gallery`} className="min-w-0">
      <div className="ambient-image-frame product-detail-light relative aspect-[4/5] overflow-hidden bg-sand/50">
        <SmartImage
          key={activeImage}
          src={activeImage}
          alt={`${productName}, ${viewLabel}`}
          label={productName}
          sizes="(min-width: 1024px) 50vw, 100vw"
          priority={activeIndex === 0}
        />
        {images.length > 1 ? (
          <div className="absolute inset-x-3 top-1/2 z-10 flex -translate-y-1/2 justify-between">
            <button
              type="button"
              onClick={selectPrevious}
              aria-label="Show previous product photo"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-paper/90 text-espresso shadow-sm transition hover:bg-paper focus-visible:outline"
            >
              <ChevronLeft aria-hidden="true" className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={selectNext}
              aria-label="Show next product photo"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-paper/90 text-espresso shadow-sm transition hover:bg-paper focus-visible:outline"
            >
              <ChevronRight aria-hidden="true" className="h-5 w-5" />
            </button>
          </div>
        ) : null}
        <p aria-live="polite" className="absolute bottom-3 right-3 z-10 bg-paper/90 px-3 py-1 text-xs text-espresso">
          {activeIndex + 1} / {images.length}
        </p>
      </div>

      {images.length > 1 ? (
        <div aria-label="Choose a product photo" className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {images.map((image, index) => {
            const label = index === 0 ? "cover photo" : `alternate angle ${index}`;
            return (
              <button
                key={image}
                type="button"
                onClick={() => setActiveIndex(index)}
                aria-label={`Show ${label} of ${productName}`}
                aria-pressed={activeIndex === index}
                className={`relative aspect-[4/5] overflow-hidden border bg-sand/50 text-left focus-visible:outline ${activeIndex === index ? "border-leather ring-2 ring-leather ring-offset-2" : "border-sand"}`}
              >
                <SmartImage
                  src={image}
                  alt=""
                  label={productName}
                  sizes="(min-width: 640px) 12vw, 42vw"
                />
              </button>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
