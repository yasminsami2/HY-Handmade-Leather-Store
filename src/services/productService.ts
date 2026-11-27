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
}

function mapProduct(row: ProductRow): Product {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    category: row.category,
    description: row.description,
    leatherType: row.leather_type,
    price: Number(row.price),
    ...(row.discount_price === null ? {} : { discountPrice: Number(row.discount_price) }),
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
  };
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
      const { data, error } = await client
        .from("products")
        .select("*")
        .eq("published", true)
        .order("created_at", { ascending: false });
      if (error) throw new Error(`Could not load products: ${error.message}`);
      return (data as ProductRow[]).map(mapProduct);
    }
    return products;
  },
  async getBySlug(slug) {
    const client = getPublicSupabaseClient();
    if (client) {
      const { data, error } = await client
        .from("products")
        .select("*")
        .eq("slug", slug)
        .eq("published", true)
        .maybeSingle();
      if (error) throw new Error(`Could not load product: ${error.message}`);
      return data ? mapProduct(data as ProductRow) : undefined;
    }
    return products.find((p) => p.slug === slug);
  },
  async getById(id) {
    const client = getPublicSupabaseClient();
    if (client) {
      const { data, error } = await client
        .from("products")
        .select("*")
        .eq("id", id)
        .eq("published", true)
        .maybeSingle();
      if (error) throw new Error(`Could not load product: ${error.message}`);
      return data ? mapProduct(data as ProductRow) : undefined;
    }
    return products.find((p) => p.id === id);
  },
  async getCategories() {
    const client = getPublicSupabaseClient();
    if (client) {
      const { data, error } = await client
        .from("categories")
        .select("*")
        .eq("published", true)
        .order("name");
      if (error) throw new Error(`Could not load categories: ${error.message}`);
      return (data ?? []).map((row) => ({
        slug: row.slug,
        name: row.name,
        description: row.description,
        image: row.image,
        published: row.published,
      })) as Category[];
    }
    return categories;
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
