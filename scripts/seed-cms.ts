import { createClient } from "@supabase/supabase-js";
import { categories, collections } from "../src/data/categories";
import { products } from "../src/data/products";
import { defaultSiteContent } from "../src/data/siteContent";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceRoleKey) {
  throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY before importing the initial catalog.");
}

const supabase = createClient(url, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function seed() {
  const productRows = products.map((product) => ({
    id: product.id,
    name: product.name,
    slug: product.slug,
    category: product.category,
    description: product.description,
    leather_type: product.leatherType,
    price: product.price,
    discount_price: product.discountPrice ?? null,
    images: product.images,
    colors: product.colors,
    sizes: product.sizes,
    sku: product.sku,
    stock: product.stock,
    featured: product.featured,
    best_seller: product.bestSeller,
    new_arrival: product.newArrival,
    published: true,
    specifications: product.specifications,
    video_urls: [],
    created_at: product.createdAt,
  }));
  const categoryRows = categories.map((item, display_order) => ({ ...item, display_order, published: true }));
  const collectionRows = collections.map(({ categories: categorySlugs, ...item }) => ({
    ...item,
    category_slugs: categorySlugs,
    published: true,
  }));
  const contentRows = Object.entries(defaultSiteContent).map(([content_key, content]) => ({
    content_key,
    content,
    published: true,
  }));

  const productResult = await supabase.from("products").upsert(productRows, { onConflict: "id", ignoreDuplicates: true });
  if (productResult.error) throw new Error(`Could not import products: ${productResult.error.message}`);
  console.log(`Imported ${productRows.length} products without overwriting existing records.`);

  const categoryResult = await supabase.from("categories").upsert(categoryRows, { onConflict: "slug", ignoreDuplicates: true });
  if (categoryResult.error) throw new Error(`Could not import categories: ${categoryResult.error.message}`);
  console.log(`Imported ${categoryRows.length} categories without overwriting existing records.`);

  const collectionResult = await supabase.from("collections").upsert(collectionRows, { onConflict: "slug", ignoreDuplicates: true });
  if (collectionResult.error) throw new Error(`Could not import collections: ${collectionResult.error.message}`);
  console.log(`Imported ${collectionRows.length} collections without overwriting existing records.`);

  const contentResult = await supabase.from("site_content").upsert(contentRows, { onConflict: "content_key", ignoreDuplicates: true });
  if (contentResult.error) throw new Error(`Could not import website content: ${contentResult.error.message}`);
  console.log(`Imported ${contentRows.length} website content records without overwriting existing records.`);
}

seed().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
