import { z } from "zod";
import { defaultSiteContent, type SiteContentKey } from "@/data/siteContent";

const slug = z.string().trim().min(1).max(80).regex(/^[a-z0-9-]+$/);
const storedUrl = z.string().trim().max(2048).refine(
  (value) => {
    if (value.startsWith("/") && !value.startsWith("//")) return true;
    try {
      const url = new URL(value);
      return url.protocol === "https:" &&
        (url.hostname.endsWith(".supabase.co") || url.hostname === "images.unsplash.com");
    } catch {
      return false;
    }
  },
  "Use a site-relative image path or a trusted HTTPS media URL.",
);

export const productInputSchema = z.object({
  name: z.string().trim().min(1).max(160),
  slug,
  category: slug,
  description: z.string().trim().max(12000),
  leatherType: z.string().trim().max(160),
  price: z.number().finite().min(0),
  discountPrice: z.number().finite().min(0).nullable(),
  images: z.array(storedUrl).max(20),
  colors: z.array(z.object({ name: z.string().trim().min(1).max(60), hex: z.string().regex(/^#[0-9a-f]{6}$/i) })).max(30),
  sizes: z.array(z.string().trim().min(1).max(60)).max(30),
  sku: z.string().trim().min(1).max(100),
  stock: z.number().int().min(0).max(100000),
  featured: z.boolean(),
  bestSeller: z.boolean(),
  newArrival: z.boolean(),
  published: z.boolean(),
  specifications: z.array(z.object({ label: z.string().trim().min(1).max(100), value: z.string().trim().max(500) })).max(50),
  videoUrls: z.array(storedUrl).max(20),
});

export const categoryInputSchema = z.object({
  slug,
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000),
  image: storedUrl,
  displayOrder: z.number().int().min(0).default(0),
  published: z.boolean(),
});

export const collectionInputSchema = z.object({
  slug,
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000),
  categories: z.array(slug).max(100),
  image: storedUrl,
  published: z.boolean(),
});

export const offerInputSchema = z.object({
  name: z.string().trim().min(1).max(120),
  discountType: z.enum(["percentage", "fixed"]),
  discountValue: z.number().finite().positive().max(1000000),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  enabled: z.boolean(),
  productIds: z.array(z.string().min(1).max(100)).min(1).max(200)
    .refine((ids) => new Set(ids).size === ids.length, "Select each product only once."),
}).refine((offer) => new Date(offer.endsAt) > new Date(offer.startsAt), {
  message: "The end time must be after the start time.",
  path: ["endsAt"],
}).refine((offer) => offer.discountType !== "percentage" || offer.discountValue <= 100, {
  message: "Percentage discounts cannot exceed 100%.",
  path: ["discountValue"],
});

const shortText = z.string().trim().min(1).max(5000);
const secureUrl = z.string().url().refine((value) => value.startsWith("https://"), "Use a secure HTTPS URL.");

export const contentSchemas = {
  home: z.object({
    heroTitle: shortText,
    heroDescription: shortText,
    heroImage: storedUrl,
    heroVideoUrl: z.union([z.literal(""), storedUrl]),
    heroImageAlt: shortText,
    heroFacts: z.array(z.object({ title: shortText, text: shortText })).min(1).max(8),
    newsletterTitle: shortText,
    newsletterDescription: shortText,
  }).strict(),
  about: z.object({
    eyebrow: shortText,
    title: shortText,
    storyParagraphs: z.array(shortText).min(1).max(8),
    image: storedUrl,
    imageAlt: shortText,
    craftTitle: shortText,
    craftDescription: shortText,
  }).strict(),
  announcement: z.object({
    message: shortText,
    linkLabel: z.string().trim().min(1).max(100),
  }).strict(),
  settings: z.object({
    name: z.string().trim().min(1).max(160),
    shortName: z.string().trim().min(1).max(60),
    tagline: shortText,
    description: shortText,
    email: z.string().email().max(254),
    phone: z.string().trim().min(3).max(40),
    whatsappNumber: z.string().regex(/^\d{8,20}$/),
    address: z.string().trim().min(1).max(300),
    hours: z.string().trim().min(1).max(160),
    instagram: secureUrl,
    instagramHandle: z.string().trim().min(1).max(100),
    facebook: secureUrl,
    tiktok: secureUrl,
    flatShippingRate: z.number().finite().min(0).max(100000),
    freeShippingThreshold: z.number().finite().min(0).max(1000000),
  }).strict(),
} satisfies Record<SiteContentKey, z.ZodType>;

export const contentInputSchema = z.object({
  content: z.record(z.string(), z.unknown()).refine((content) => JSON.stringify(content).length <= 100_000, "Content must be under 100 KB."),
  published: z.boolean(),
});

export function validateContent(key: SiteContentKey, value: unknown) {
  return contentSchemas[key].safeParse(value);
}

export function productToRow(product: z.infer<typeof productInputSchema>, id: string) {
  return {
    id,
    name: product.name,
    slug: product.slug,
    category: product.category,
    description: product.description,
    leather_type: product.leatherType,
    price: product.price,
    discount_price: product.discountPrice,
    images: product.images,
    colors: product.colors,
    sizes: product.sizes,
    sku: product.sku,
    stock: product.stock,
    featured: product.featured,
    best_seller: product.bestSeller,
    new_arrival: product.newArrival,
    published: product.published,
    specifications: product.specifications,
    video_urls: product.videoUrls,
    updated_at: new Date().toISOString(),
  };
}

export function productFromRow(row: Record<string, unknown>) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    category: row.category,
    description: row.description,
    leatherType: row.leather_type,
    price: Number(row.price),
    discountPrice: row.discount_price === null ? null : Number(row.discount_price),
    images: row.images,
    colors: row.colors,
    sizes: row.sizes,
    sku: row.sku,
    stock: row.stock,
    featured: row.featured,
    bestSeller: row.best_seller,
    newArrival: row.new_arrival,
    published: row.published,
    specifications: row.specifications,
    videoUrls: row.video_urls,
    createdAt: row.created_at,
    deletedAt: row.deleted_at ?? null,
  };
}
