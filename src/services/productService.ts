import { categories, collections } from "@/data/categories";
import { products } from "@/data/products";
import type { Category, Collection, Product } from "@/types";
import { getPublicSupabaseClient } from "@/lib/supabase/server";

interface ProductRow {
  id: string;
  name: string;
  slug: string;
  category: Product["category"];
  description: string;
  leather_type: string;
  price: number;
  discount_price: number | null;
  images: string[];
  colors: Product["colors"];
  sizes: string[];
  sku: string;
  stock: number;
  featured: boolean;
  best_seller: boolean;
  new_arrival: boolean;
  published: boolean;
  specifications: Product["specifications"];
  video_urls: string[];
  created_at: string;
  deleted_at?: string | null;
}

function mapProduct(row: ProductRow, effectiveDiscountPrice?: number, categoryName?: string, offerRefreshAt?: string): Product {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    category: row.category,
    ...(categoryName ? { categoryName } : {}),
    ...(offerRefreshAt ? { offerRefreshAt } : {}),
    description: row.description,
    leatherType: row.leather_type,
    price: Number(row.price),
    ...(effectiveDiscountPrice === undefined ? {} : { discountPrice: effectiveDiscountPrice }),
    images: row.images,
    colors: row.colors,
    sizes: row.sizes,
    sku: row.sku,
    stock: row.stock,
    featured: row.featured,
    bestSeller: row.best_seller,
    newArrival: row.new_arrival,
    specifications: row.specifications,
    createdAt: row.created_at,
    published: row.published,
    videoUrls: row.video_urls,
    deletedAt: row.deleted_at ?? null,
  };
}

interface OfferRow {
  id: string;
  discount_type: "percentage" | "fixed";
  discount_value: number;
  starts_at: string;
  ends_at: string;
  enabled: boolean;
  offer_products: { product_id: string }[];
}

async function getCmsProducts(client: NonNullable<ReturnType<typeof getPublicSupabaseClient>>) {
  const [productResult, offerResult, categoryResult] = await Promise.all([
    client.from("products").select("*").eq("published", true).is("deleted_at", null).order("created_at", { ascending: false }),
    client.from("offers").select("id,discount_type,discount_value,starts_at,ends_at,enabled,offer_products(product_id)"),
    client.from("categories").select("slug,name").eq("published", true),
  ]);
  if (productResult.error) throw new Error(`Could not load products: ${productResult.error.message}`);
  if (offerResult.error) throw new Error(`Could not load active offers: ${offerResult.error.message}`);
  if (categoryResult.error) throw new Error(`Could not load product categories: ${categoryResult.error.message}`);

  const now = Date.now();
  const categoryNames = new Map((categoryResult.data ?? []).map((category) => [category.slug, category.name]));
  const offersByProduct = new Map<string, OfferRow[]>();
  for (const offer of (offerResult.data ?? []) as unknown as OfferRow[]) {
    for (const assignment of offer.offer_products ?? []) {
      const rows = offersByProduct.get(assignment.product_id) ?? [];
      rows.push(offer);
      offersByProduct.set(assignment.product_id, rows);
    }
  }

  return ((productResult.data ?? []) as ProductRow[]).map((row) => {
    const relatedOffers = offersByProduct.get(row.id) ?? [];
    const activeOffer = relatedOffers.find((offer) =>
      offer.enabled && new Date(offer.starts_at).getTime() <= now && now < new Date(offer.ends_at).getTime(),
    );
    const offerRefreshAt = relatedOffers
      .filter((offer) => offer.enabled)
      .flatMap((offer) => [offer.starts_at, offer.ends_at])
      .filter((time) => new Date(time).getTime() > now)
      .sort((a, b) => new Date(a).getTime() - new Date(b).getTime())[0];
    let discountPrice: number | undefined;
    if (relatedOffers.length) {
      if (activeOffer) {
        const amountOff = activeOffer.discount_type === "percentage"
          ? Number(row.price) * Number(activeOffer.discount_value) / 100
          : Number(activeOffer.discount_value);
        discountPrice = Math.max(0, Math.round((Number(row.price) - amountOff) * 100) / 100);
      } else if (relatedOffers.every((offer) => offer.enabled && new Date(offer.starts_at).getTime() > now) && row.discount_price !== null) {
        discountPrice = Number(row.discount_price);
      }
    } else if (row.discount_price !== null) {
      discountPrice = Number(row.discount_price);
    }
    return mapProduct(row, discountPrice, categoryNames.get(row.category), offerRefreshAt);
  });
}

/**
 * Repository contract. The local implementation reads static data.
 * Swap it for a Supabase/PostgreSQL or REST implementation without touching the UI.
 */
export interface ProductRepository {
  getAll(): Promise<Product[]>;
  getBySlug(slug: string): Promise<Product | undefined>;
  getById(id: string): Promise<Product | undefined>;
  getCategories(): Promise<Category[]>;
  getCollections(): Promise<Collection[]>;
}

const localRepository: ProductRepository = {
  async getAll() {
    const client = getPublicSupabaseClient();
    if (client) {
      return getCmsProducts(client);
    }
    return products;
  },
  async getBySlug(slug) {
    return (await localRepository.getAll()).find((product) => product.slug === slug);
  },
  async getById(id) {
    return (await localRepository.getAll()).find((product) => product.id === id);
  },
  async getCategories() {
    const client = getPublicSupabaseClient();
    if (client) {
      const { data, error } = await client
        .from("categories")
        .select("*")
        .eq("published", true)
        .order("display_order")
        .order("name");
      if (error) throw new Error(`Could not load categories: ${error.message}`);
      return (data ?? []).map((row) => ({
        slug: row.slug,
        name: row.name,
        description: row.description,
        image: row.image,
        displayOrder: row.display_order,
        published: row.published,
      })) as Category[];
    }
    return categories.map((category, displayOrder) => ({ ...category, displayOrder }));
  },
  async getCollections() {
    const client = getPublicSupabaseClient();
    if (client) {
      const { data, error } = await client
        .from("collections")
        .select("*")
        .eq("published", true)
        .order("name");
      if (error) throw new Error(`Could not load collections: ${error.message}`);
      return (data ?? []).map((row) => ({
        slug: row.slug,
        name: row.name,
        description: row.description,
        categories: row.category_slugs,
        image: row.image,
        published: row.published,
      })) as Collection[];
    }
    return collections;
  },
};

const repository: ProductRepository = localRepository;

export const productService = {
  getAll: () => repository.getAll(),
  getBySlug: (slug: string) => repository.getBySlug(slug),
  getById: (id: string) => repository.getById(id),
  getCategories: () => repository.getCategories(),
  getCollections: () => repository.getCollections(),

  async getFeatured(limit = 4) {
    return (await repository.getAll()).filter((p) => p.featured).slice(0, limit);
  },
  async getBestSellers(limit = 4) {
    return (await repository.getAll()).filter((p) => p.bestSeller).slice(0, limit);
  },
  async getNewArrivals(limit = 4) {
    return (await repository.getAll())
      .filter((p) => p.newArrival)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit);
  },
};
