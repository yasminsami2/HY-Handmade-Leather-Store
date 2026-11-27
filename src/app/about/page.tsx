import Link from "next/link";
import { Container } from "@/components/shared/Container";
import { SmartImage } from "@/components/shared/SmartImage";
import { getSiteContent } from "@/services/siteContentService";

export default async function AboutPage() {
  const content = await getSiteContent("about");
  return <main id="main"><Container className="py-12 sm:py-16">
    <p className="text-sm text-leather">{content.eyebrow}</p><h1 className="mt-2 text-display-lg">{content.title}</h1>
    <div className="mt-10 grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
      <div className="relative aspect-[4/5] overflow-hidden bg-sand">
        <SmartImage src={content.image} alt={content.imageAlt} label="The HY workshop" sizes="(min-width: 1024px) 50vw, 100vw" />
      </div>
      <div className="max-w-xl">
        <p className="text-lg leading-relaxed text-ink/75">{content.storyParagraphs[0]}</p>
        <p className="mt-5 leading-relaxed text-ink/70">{content.storyParagraphs[1]}</p>
        <h2 className="mt-10 font-display text-2xl">{content.craftTitle}</h2>
        <p className="mt-3 leading-relaxed text-ink/70">{content.craftDescription}</p>
        <div className="mt-8 flex flex-wrap gap-4">
          <Link href="/shop" className="btn btn-primary">Shop the collection</Link>
          <Link href="/custom-orders" className="btn btn-secondary">Request a custom piece</Link>
        </div>
      </div>
    </div>
  </Container></main>;
}
