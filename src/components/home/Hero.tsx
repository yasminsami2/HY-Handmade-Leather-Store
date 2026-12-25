import Link from "next/link";
import { Button } from "@/components/shared/Button";
import { Container } from "@/components/shared/Container";
import { SmartImage } from "@/components/shared/SmartImage";
import { OfferRefresh } from "@/components/products/OfferRefresh";
import { formatPrice } from "@/utils/format";
import type { Product } from "@/types";
import type { defaultSiteContent } from "@/data/siteContent";

export function Hero({
  product,
  content,
}: {
  product: Product;
  content: (typeof defaultSiteContent)["home"];
}) {
  return (
    <section className="hero-ambient border-b border-sand">
      <OfferRefresh products={[product]} />
      <Container className="grid items-center gap-12 py-12 sm:py-16 lg:grid-cols-12 lg:gap-10 lg:py-20">
        <div className="hero-rise lg:col-span-6 xl:col-span-5">
          <h1 className="text-display-xl">{content.heroTitle}</h1>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-ink/75">
            {content.heroDescription}
          </p>
          <div className="mt-10 flex flex-wrap gap-4">
            <Button href="/shop">Shop Collection</Button>
            <Button href="/custom-orders" variant="secondary">Request a custom piece</Button>
          </div>
          <ul className="mt-14 grid grid-cols-1 gap-5 border-t border-sand pt-6 sm:grid-cols-3">
            {content.heroFacts.map((f) => (
              <li key={f.title}>
                <p className="font-display text-base text-espresso">{f.title}</p>
                <p className="mt-1 text-sm text-ink/65">{f.text}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="hero-rise-delay relative lg:col-span-6 xl:col-span-7">
          <div aria-hidden className="absolute -right-3 -top-3 hidden h-full w-full border border-dashed border-leather/60 sm:block" />
          <div className="ambient-image-frame hero-image-light relative aspect-[4/5] w-full overflow-hidden bg-sand sm:aspect-[5/6]">
            {content.heroVideoUrl ? (
              <video
                src={content.heroVideoUrl}
                poster={content.heroImage}
                aria-label={content.heroImageAlt}
                controls
                playsInline
                className="h-full w-full object-cover"
              />
            ) : (
              <SmartImage
                src={content.heroImage}
                alt={content.heroImageAlt}
                label="HY Handmade Leather"
                sizes="(min-width: 1280px) 700px, (min-width: 1024px) 50vw, 100vw"
                priority
              />
            )}
          </div>
          <Link
            href={`/products/${product.slug}`}
            className="absolute bottom-5 left-5 right-5 bg-cream p-4 shadow-lift transition-colors hover:bg-paper sm:right-auto sm:min-w-[260px]"
          >
            <span className="block text-sm text-leather">Featured</span>
            <span className="mt-0.5 block font-display text-xl text-espresso">{product.name}</span>
            <span className="mt-0.5 block text-sm text-ink/70">
              {product.leatherType}, {product.discountPrice !== undefined ? <><s className="mr-2 text-ink/50">{formatPrice(product.price)}</s>{formatPrice(product.discountPrice)}</> : formatPrice(product.price)}
            </span>
          </Link>
        </div>
      </Container>
    </section>
  );
}
