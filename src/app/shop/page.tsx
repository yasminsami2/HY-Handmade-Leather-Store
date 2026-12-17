import { ShopCatalog } from "@/components/products/ShopCatalog";
import { productService } from "@/services/productService";

export const dynamic = "force-dynamic";

type SearchParams = {
  q?: string;
  category?: string;
  collection?: string;
  sort?: string;
};

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const [products, categories, collections, params] = await Promise.all([
    productService.getAll(), productService.getCategories(), productService.getCollections(), searchParams,
  ]);
  const catalogKey = [params.q, params.category, params.collection, params.sort].join("|");

  return (
    <ShopCatalog
      key={catalogKey}
      products={products}
      categories={categories}
      collections={collections}
      initialQuery={params.q ?? ""}
      initialCategory={params.category ?? ""}
      initialCollection={params.collection ?? ""}
      initialSort={params.sort ?? "featured"}
    />
  );
}
