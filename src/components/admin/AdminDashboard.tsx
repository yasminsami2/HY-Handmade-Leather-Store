"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Check, Eye, EyeOff, LogOut, Plus, Search, Trash2, Upload, X } from "lucide-react";
import { categories as storefrontCategories } from "@/data/categories";
import { defaultSiteContent, type SiteContentKey } from "@/data/siteContent";
import type { Category, Collection, Offer, Product, ProductColor } from "@/types";
import { getBrowserSupabaseClient } from "@/lib/supabase/browser";

type Tab = "overview" | "products" | "media" | "taxonomy" | "content" | "offers";
type MediaItem = {
  id: string;
  public_url: string;
  file_name: string;
  media_type: "image" | "video";
  mime_type: string;
  file_size: number;
  created_at: string;
};
type CmsContent = { key: SiteContentKey; content: Record<string, unknown>; published: boolean };
type ProductDraft = Omit<Product, "createdAt"> & { createdAt?: string };
type OfferDraft = Omit<Offer, "id"> & { id?: string };
type TaxonomyDraft = {
  slug: string;
  name: string;
  description: string;
  image: string;
  published: boolean;
  displayOrder?: number;
  editingExisting?: boolean;
  categories?: string[];
};

const tabs: { id: Tab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "products", label: "Products" },
  { id: "taxonomy", label: "Categories" },
  { id: "offers", label: "Offers" },
];

const blankProduct = (category = "accessories"): ProductDraft => ({
  id: "",
  name: "",
  slug: "",
  category: category as Product["category"],
  description: "",
  leatherType: "",
  price: 0,
  discountPrice: undefined,
  images: [],
  colors: [{ name: "Natural", hex: "#8B5E3C" }],
  sizes: ["One size"],
  sku: "",
  stock: 0,
  featured: false,
  bestSeller: false,
  newArrival: false,
  published: false,
  specifications: [],
  videoUrls: [],
});

const asLines = (value: unknown) => Array.isArray(value) ? value.join("\n") : "";

function localDateTime(value: string) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function blankOffer(): OfferDraft {
  const now = new Date();
  return {
    name: "",
    discountType: "percentage",
    discountValue: 10,
    startsAt: localDateTime(now.toISOString()),
    endsAt: localDateTime(new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString()),
    enabled: true,
    productIds: [],
  };
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: init?.body instanceof FormData
      ? init.headers
      : { "Content-Type": "application/json", ...init?.headers },
  });
  const body = await response.json().catch(() => ({})) as { error?: string } & T;
  if (!response.ok) throw new Error(body.error ?? `Request failed (${response.status}).`);
  return body;
}

async function optimizeImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Your browser could not prepare this image for upload.");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error("Could not optimize this image."));
    }, "image/webp", 0.82);
  });
  const safeName = `${file.name.replace(/\.[^.]+$/, "")}.webp`;
  return new File([blob], safeName, { type: "image/webp", lastModified: Date.now() });
}

function productDraftFromProduct(product: Product): ProductDraft {
  return {
    ...product,
    published: product.published ?? true,
    videoUrls: product.videoUrls ?? [],
  };
}

function productPayload(draft: ProductDraft) {
  return {
    ...draft,
    discountPrice: draft.discountPrice ?? null,
    images: draft.images,
    colors: draft.colors,
    sizes: draft.sizes,
    specifications: draft.specifications,
    videoUrls: draft.videoUrls ?? [],
    published: Boolean(draft.published),
  };
}

export function AdminDashboard() {
  const [tab, setTab] = useState<Tab>("overview");
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [content, setContent] = useState<CmsContent[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [productFilter, setProductFilter] = useState<"all" | "published" | "hidden">("all");
  const [editingProduct, setEditingProduct] = useState<ProductDraft | null>(null);
  const [taxonomyKind, setTaxonomyKind] = useState<"categories" | "collections">("categories");
  const [editingTaxonomy, setEditingTaxonomy] = useState<TaxonomyDraft | null>(null);
  const [editingOffer, setEditingOffer] = useState<OfferDraft | null>(null);
  const [editingContentKey, setEditingContentKey] = useState<SiteContentKey>("home");
  const [contentPublished, setContentPublished] = useState(true);
  const productCategoryOptions = categories.length ? categories : storefrontCategories;

  function categoryOptionsForProduct(categorySlug: Product["category"]) {
    const options = [...productCategoryOptions];
    if (!options.some((category) => category.slug === categorySlug)) {
      const knownCategory = storefrontCategories.find((category) => category.slug === categorySlug);
      if (knownCategory) options.push(knownCategory);
    }
    return options;
  }

  async function loadDashboard() {
    setLoading(true);
    setError("");
    try {
      const [nextProducts, nextCategories, nextCollections, nextMedia, nextContent, nextOffers] = await Promise.all([
        api<Product[]>("/api/admin/products"),
        api<Category[]>("/api/admin/taxonomy/categories"),
        api<Collection[]>("/api/admin/taxonomy/collections"),
        api<MediaItem[]>("/api/admin/media"),
        api<CmsContent[]>("/api/admin/content"),
        api<Offer[]>("/api/admin/offers"),
      ]);
      setProducts(nextProducts);
      setCategories(nextCategories);
      setCollections(nextCollections);
      setMedia(nextMedia);
      setContent(nextContent);
      setOffers(nextOffers);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load dashboard data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadDashboard();
  }, []);

  const publishedCount = products.filter((product) => product.published).length;
  const hiddenCount = products.length - publishedCount;
  const visibleProducts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return products.filter((product) => {
      const matchesStatus = productFilter === "all" ||
        (productFilter === "published" ? product.published : !product.published);
      return matchesStatus && (!query || `${product.name} ${product.sku} ${product.category}`.toLocaleLowerCase().includes(query));
    });
  }, [products, productFilter, search]);

  function announce(message: string) {
    setError("");
    setNotice(message);
    window.setTimeout(() => setNotice(""), 4000);
  }

  async function saveProduct(event: FormEvent<HTMLFormElement>, product: ProductDraft) {
    event.preventDefault();
    setError("");
    try {
      const payload = productPayload(product);
      await api(product.id ? `/api/admin/products/${product.id}` : "/api/admin/products", {
        method: product.id ? "PUT" : "POST",
        body: JSON.stringify(payload),
      });
      setEditingProduct(null);
      await loadDashboard();
      announce("Product saved successfully.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save product.");
    }
  }

  async function deleteProduct(product: Product) {
    if (!window.confirm(`Delete ${product.name} from the storefront? Its record will be archived to preserve existing references.`)) return;
    try {
      await api(`/api/admin/products/${product.id}`, { method: "DELETE" });
      await loadDashboard();
      announce("Product deleted.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not delete product.");
    }
  }

  async function setProductPublished(product: Product) {
    try {
      const draft = productDraftFromProduct(product);
      await api(`/api/admin/products/${product.id}`, {
        method: "PUT",
        body: JSON.stringify(productPayload({ ...draft, published: !product.published })),
      });
      await loadDashboard();
      announce(product.published ? "Product hidden from the storefront." : "Product published on the storefront.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update product visibility.");
    }
  }

  async function uploadFiles(files: FileList | null, onUploaded?: (items: MediaItem[]) => void) {
    if (!files?.length) return;
    setError("");
    setNotice(`Preparing ${files.length} file${files.length === 1 ? "" : "s"}…`);
    const uploaded: MediaItem[] = [];
    try {
      for (const original of Array.from(files)) {
        const originalType = original.type;
        const originalLimit = originalType.startsWith("image/") ? 20 * 1024 * 1024 : 100 * 1024 * 1024;
        if (original.size > originalLimit) throw new Error(`${original.name} is too large.`);
        const file = await optimizeImage(original);
        const mime = file.type;
        const extension = mime === "image/webp" ? "webp"
          : mime === "image/jpeg" ? "jpg"
            : mime === "image/png" ? "png"
              : mime === "image/avif" ? "avif"
                : mime === "video/mp4" ? "mp4"
                  : mime === "video/webm" ? "webm"
                    : mime === "video/quicktime" ? "mov"
                      : null;
        const mediaType = mime.startsWith("image/") ? "image" : mime.startsWith("video/") ? "video" : null;
        if (!extension || !mediaType) throw new Error(`${original.name} has an unsupported media type.`);
        const storagePath = `${mediaType}/${crypto.randomUUID()}.${extension}`;
        const supabase = getBrowserSupabaseClient();
        const { error: uploadError } = await supabase.storage.from("cms-media").upload(storagePath, file, {
          contentType: mime,
          cacheControl: "31536000",
          upsert: false,
        });
        if (uploadError) throw new Error(`Could not upload ${original.name}: ${uploadError.message}`);
        const { data: { publicUrl } } = supabase.storage.from("cms-media").getPublicUrl(storagePath);
        try {
          uploaded.push(await api<MediaItem>("/api/admin/media", {
            method: "POST",
            body: JSON.stringify({
              storage_path: storagePath,
              public_url: publicUrl,
              file_name: file.name,
              media_type: mediaType,
              mime_type: mime,
              file_size: file.size,
            }),
          }));
        } catch (reason) {
          const { error: cleanupError } = await supabase.storage.from("cms-media").remove([storagePath]);
          const cleanupText = cleanupError ? ` Cleanup failed: ${cleanupError.message}` : "";
          throw new Error(`${reason instanceof Error ? reason.message : "Could not save uploaded media."}${cleanupText}`);
        }
      }
      setMedia((current) => [...uploaded, ...current]);
      onUploaded?.(uploaded);
      announce(`${uploaded.length} file${uploaded.length === 1 ? "" : "s"} uploaded${uploaded.some((item, index) => item.file_name !== files[index]?.name) ? " and images optimized" : ""}.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Upload failed.");
      await loadDashboard();
    }
  }

  async function deleteMedia(item: MediaItem) {
    if (!window.confirm(`Permanently delete “${item.file_name}”? Products using this file may no longer display it.`)) return;
    try {
      await api(`/api/admin/media/${item.id}`, { method: "DELETE" });
      setMedia((current) => current.filter((entry) => entry.id !== item.id));
      announce("Media deleted.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not delete media.");
    }
  }

  async function saveTaxonomy(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingTaxonomy) return;
    try {
      const { editingExisting: _editingExisting, ...draft } = editingTaxonomy;
      const payload = taxonomyKind === "collections"
        ? { ...draft, categories: editingTaxonomy.categories ?? [] }
        : { ...draft, displayOrder: draft.displayOrder ?? categories.length };
      await api(`/api/admin/taxonomy/${taxonomyKind}`, { method: "POST", body: JSON.stringify(payload) });
      setEditingTaxonomy(null);
      await loadDashboard();
      announce(`${taxonomyKind === "categories" ? "Category" : "Collection"} saved.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save item.");
    }
  }

  async function moveCategory(category: Category, direction: -1 | 1) {
    const ordered = [...categories].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
    const index = ordered.findIndex((item) => item.slug === category.slug);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= ordered.length) return;
    [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
    try {
      await Promise.all(ordered.map((item, displayOrder) => api("/api/admin/taxonomy/categories", {
        method: "POST",
        body: JSON.stringify({ ...item, displayOrder }),
      })));
      await loadDashboard();
      announce("Category order saved.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not reorder categories.");
    }
  }

  async function deleteTaxonomy(item: TaxonomyDraft) {
    if (!window.confirm(`Delete “${item.name}”?`)) return;
    try {
      await api(`/api/admin/taxonomy/${taxonomyKind}/${item.slug}`, { method: "DELETE" });
      await loadDashboard();
      announce("Item deleted.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not delete item.");
    }
  }

  async function saveContent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const row = content.find((item) => item.key === editingContentKey);
    if (!row) return;
    try {
      await api("/api/admin/content", {
        method: "PUT",
        body: JSON.stringify({ key: row.key, content: row.content, published: contentPublished }),
      });
      await loadDashboard();
      announce("Website content saved.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save website content.");
    }
  }

  async function saveOffer(event: FormEvent<HTMLFormElement>, offer: OfferDraft) {
    event.preventDefault();
    try {
      const payload = {
        ...offer,
        startsAt: new Date(offer.startsAt).toISOString(),
        endsAt: new Date(offer.endsAt).toISOString(),
      };
      await api("/api/admin/offers", {
        method: offer.id ? "PUT" : "POST",
        body: JSON.stringify(payload),
      });
      setEditingOffer(null);
      await loadDashboard();
      announce("Offer saved successfully.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save offer.");
    }
  }

  async function setOfferEnabled(offer: Offer, enabled: boolean) {
    try {
      await api(`/api/admin/offers/${offer.id}`, {
        method: "PATCH",
        body: JSON.stringify({ enabled }),
      });
      await loadDashboard();
      announce(enabled ? "Offer enabled." : "Offer disabled.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update offer.");
    }
  }

  async function signOut() {
    const { error: signOutError } = await getBrowserSupabaseClient().auth.signOut();
    if (signOutError) {
      setError(`Could not sign out: ${signOutError.message}`);
      return;
    }
    window.location.assign("/admin/login");
  }

  const buttonClass = "border border-sand px-4 py-2 text-sm text-espresso transition-colors hover:bg-sand";
  const contentRow = content.find((item) => item.key === editingContentKey);
  const taxonomyItems = taxonomyKind === "categories"
    ? [...categories].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
    : collections;

  return (
    <main id="main" className="min-h-[70vh] bg-cream">
      <div className="border-b border-sand bg-paper">
        <div className="container-page flex flex-wrap items-center justify-between gap-4 py-6">
          <div>
            <p className="text-sm text-leather">HY Handmade Leather Products</p>
            <h1 className="mt-1 font-display text-3xl text-espresso">Admin dashboard</h1>
          </div>
          <div className="flex items-center gap-3">
            <a href="/" className={buttonClass}>View store</a>
            <button type="button" onClick={signOut} className={buttonClass}><LogOut className="mr-2 inline h-4 w-4" />Sign out</button>
          </div>
        </div>
      </div>

      <div className="container-page py-8">
        {notice ? <p className="mb-5 border border-leather/30 bg-paper p-3 text-sm text-espresso" role="status">{notice}</p> : null}
        {error ? <p className="mb-5 border border-red-800/30 bg-paper p-3 text-sm text-red-800" role="alert">{error}</p> : null}

        <nav aria-label="Dashboard" className="-mx-5 mb-8 overflow-x-auto px-5">
          <ul className="flex min-w-max gap-2 border-b border-sand">
            {tabs.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  aria-current={tab === item.id ? "page" : undefined}
                  onClick={() => { setTab(item.id); setEditingProduct(null); setEditingTaxonomy(null); setEditingOffer(null); }}
                  className={`border-b-2 px-4 py-3 text-sm transition-colors ${tab === item.id ? "border-leather text-leather" : "border-transparent text-ink/65 hover:text-espresso"}`}
                >
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        {loading ? <p className="py-12 text-center text-sm text-ink/65">Loading your store data…</p> : null}

        {!loading && tab === "overview" ? (
          <section aria-label="Store overview">
            <div className="grid gap-4 sm:grid-cols-3">
              <StatCard label="Total products" value={products.length} />
              <StatCard label="Published" value={publishedCount} />
              <StatCard label="Hidden" value={hiddenCount} />
            </div>
            <div className="mt-8 grid gap-6 lg:grid-cols-2">
              <div className="card p-6">
                <h2 className="font-display text-xl">Your catalog</h2>
                <p className="mt-2 text-sm text-ink/70">Search the catalog, update product details and photos, and manage storefront visibility.</p>
                <button type="button" className="btn btn-primary mt-5" onClick={() => { setTab("products"); setEditingProduct(blankProduct(productCategoryOptions[0]?.slug)); }}>Add a product</button>
              </div>
              <div className="card p-6">
                <h2 className="font-display text-xl">Media library</h2>
                <p className="mt-2 text-sm text-ink/70">Upload and manage product photos stored in Supabase.</p>
                <button type="button" className="btn btn-secondary mt-5" onClick={() => setTab("media")}>Open media library</button>
              </div>
            </div>
          </section>
        ) : null}

        {!loading && tab === "products" ? (
          <section>
            <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-wrap gap-3">
                <label className="relative">
                  <span className="sr-only">Search products</span>
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/50" aria-hidden />
                  <input value={search} onChange={(event) => setSearch(event.target.value)} className="field !w-64 !pl-9" placeholder="Search products" />
                </label>
                <select className="field !w-auto" value={productFilter} onChange={(event) => setProductFilter(event.target.value as typeof productFilter)} aria-label="Filter by visibility">
                  <option value="all">All products</option><option value="published">Published</option><option value="hidden">Hidden</option>
                </select>
              </div>
              <div className="flex gap-2">
                <button type="button" className={buttonClass} onClick={() => setTab("media")}>Media library</button>
                <button type="button" className="btn btn-primary" onClick={() => setEditingProduct(blankProduct(productCategoryOptions[0]?.slug))}><Plus className="h-4 w-4" />Add product</button>
              </div>
            </div>

            {editingProduct ? (
              <ProductEditor
                product={editingProduct}
                categories={categoryOptionsForProduct(editingProduct.category)}
                media={media}
                onChange={setEditingProduct}
                onSave={saveProduct}
                onCancel={() => setEditingProduct(null)}
                onUpload={uploadFiles}
              />
            ) : null}

            <div className="overflow-x-auto border border-sand bg-paper">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-sand bg-cream text-ink/65"><tr><th className="p-4">Product</th><th className="p-4">Category</th><th className="p-4">Price</th><th className="p-4">Status</th><th className="p-4">Actions</th></tr></thead>
                <tbody>
                  {visibleProducts.map((product) => (
                    <tr key={product.id} className="border-b border-sand/70 last:border-0">
                      <td className="p-4"><div className="flex items-center gap-3">{product.images[0] ? <img src={product.images[0]} alt="" className="h-14 w-12 rounded object-cover" /> : <div className="flex h-14 w-12 items-center justify-center rounded bg-sand text-espresso" aria-label="No product photo">—</div>}<div><span className="block font-medium text-espresso">{product.name}</span><span className="text-xs text-ink/55">{product.sku}</span></div></div></td>
                      <td className="p-4">{productCategoryOptions.find((category) => category.slug === product.category)?.name ?? product.category}</td>
                      <td className="p-4">EGP {product.price.toLocaleString()}</td>
                      <td className="p-4"><span className={product.published ? "text-leather" : "text-ink/55"}>{product.published ? "Published" : "Hidden"}</span></td>
                      <td className="p-4"><div className="flex gap-2"><button type="button" className={buttonClass} onClick={() => setEditingProduct(productDraftFromProduct(product))}>Edit</button><button type="button" className={buttonClass} onClick={() => void setProductPublished(product)} aria-label={product.published ? `Hide ${product.name}` : `Publish ${product.name}`} title={product.published ? "Hide product" : "Publish product"}>{product.published ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button><button type="button" aria-label={`Delete ${product.name}`} className={`${buttonClass} text-red-800`} onClick={() => void deleteProduct(product)}><Trash2 className="h-4 w-4" /></button></div></td>
                    </tr>
                  ))}
                  {!visibleProducts.length ? <tr><td colSpan={5} className="p-8 text-center text-ink/60">No products match these filters.</td></tr> : null}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {!loading && tab === "media" ? (
          <MediaLibrary media={media} onUpload={uploadFiles} onDelete={deleteMedia} />
        ) : null}

        {!loading && tab === "taxonomy" ? (
          <section>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl">Categories</h2>
                <p className="mt-1 text-sm text-ink/65">Update product grouping, images and storefront visibility.</p>
              </div>
              <div className="flex gap-3">
                <select aria-label="Taxonomy type" value={taxonomyKind} onChange={(event) => { setTaxonomyKind(event.target.value as typeof taxonomyKind); setEditingTaxonomy(null); }} className="field !w-auto">
                  <option value="categories">Categories</option><option value="collections">Collections</option>
                </select>
                <button type="button" className="btn btn-primary" onClick={() => setEditingTaxonomy({ slug: "", name: "", description: "", image: "", published: true, displayOrder: categories.length, ...(taxonomyKind === "collections" ? { categories: [] } : {}) })}><Plus className="h-4 w-4" />Add</button>
              </div>
            </div>
            {editingTaxonomy ? (
              <TaxonomyEditor
                item={editingTaxonomy}
                kind={taxonomyKind}
                categories={categories}
                onChange={setEditingTaxonomy}
                onSave={saveTaxonomy}
                onCancel={() => setEditingTaxonomy(null)}
              />
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {taxonomyItems.map((item, itemIndex) => (
                <article key={item.slug} className="card p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div><h3 className="font-display text-xl">{item.name}</h3><p className="mt-1 text-xs text-ink/55">/{item.slug}</p></div>
                    <span className="text-xs text-leather">{item.published === false ? "Draft" : "Published"}</span>
                  </div>
                  <p className="mt-3 line-clamp-2 text-sm text-ink/70">{item.description}</p>
                  <div className="mt-4 flex gap-2">
                    <button type="button" className={buttonClass} onClick={() => setEditingTaxonomy({
                      slug: item.slug, name: item.name, description: item.description, image: item.image, displayOrder: taxonomyKind === "categories" ? (item as Category).displayOrder : undefined, editingExisting: true,
                      published: item.published !== false,
                      ...(taxonomyKind === "collections" ? { categories: (item as Collection).categories } : {}),
                    })}>Edit</button>
                    <button type="button" className={`${buttonClass} text-red-800`} onClick={() => void deleteTaxonomy({
                      slug: item.slug, name: item.name, description: item.description, image: item.image, published: true, displayOrder: taxonomyKind === "categories" ? (item as Category).displayOrder : undefined,
                    })}>Delete</button>
                    {taxonomyKind === "categories" ? <><button type="button" className={buttonClass} disabled={itemIndex === 0} aria-label={`Move ${item.name} up`} onClick={() => void moveCategory(item as Category, -1)}>Move up</button><button type="button" className={buttonClass} disabled={itemIndex === taxonomyItems.length - 1} aria-label={`Move ${item.name} down`} onClick={() => void moveCategory(item as Category, 1)}>Move down</button></> : null}
                  </div>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {!loading && tab === "content" && contentRow ? (
          <ContentEditor
            row={contentRow}
            allContent={content}
            published={contentPublished}
            onSelect={(key) => {
              const next = content.find((item) => item.key === key);
              setEditingContentKey(key);
              setContentPublished(next?.published ?? true);
            }}
            onPublishedChange={setContentPublished}
            onChange={(next) => setContent((current) => current.map((item) => item.key === next.key ? next : item))}
            onSave={saveContent}
          />
        ) : null}

        {!loading && tab === "offers" ? (
          <section aria-label="Offers">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
              <div><h2 className="font-display text-2xl">Offers</h2><p className="mt-1 text-sm text-ink/65">Schedule percentage or fixed EGP discounts for selected products.</p></div>
              <button type="button" className="btn btn-primary" onClick={() => setEditingOffer(blankOffer())}><Plus className="h-4 w-4" />Create offer</button>
            </div>
            {editingOffer ? <OfferEditor offer={editingOffer} products={products} onChange={setEditingOffer} onSave={saveOffer} onCancel={() => setEditingOffer(null)} /> : null}
            <div className="overflow-x-auto border border-sand bg-paper">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="border-b border-sand bg-cream text-ink/65"><tr><th className="p-4">Offer</th><th className="p-4">Discount</th><th className="p-4">Products</th><th className="p-4">Schedule</th><th className="p-4">Status</th><th className="p-4">Actions</th></tr></thead>
                <tbody>{offers.map((offer) => {
                  const now = Date.now();
                  const status = !offer.enabled ? "Disabled" : now < new Date(offer.startsAt).getTime() ? "Scheduled" : now >= new Date(offer.endsAt).getTime() ? "Expired" : "Active";
                  const productNames = offer.productIds.map((id) => products.find((product) => product.id === id)?.name ?? "Deleted product");
                  return <tr key={offer.id} className="border-b border-sand/70 last:border-0">
                    <td className="p-4 font-medium text-espresso">{offer.name}</td>
                    <td className="p-4">{offer.discountType === "percentage" ? `${offer.discountValue}%` : `EGP ${offer.discountValue.toLocaleString()}`}</td>
                    <td className="max-w-56 p-4">{productNames.join(", ")}</td>
                    <td className="p-4">{new Date(offer.startsAt).toLocaleString()}<br /><span className="text-xs text-ink/55">to {new Date(offer.endsAt).toLocaleString()}</span></td>
                    <td className="p-4"><span className={status === "Active" ? "text-leather" : "text-ink/55"}>{status}</span></td>
                    <td className="p-4"><div className="flex gap-2"><button type="button" className={buttonClass} onClick={() => setEditingOffer({ ...offer, startsAt: localDateTime(offer.startsAt), endsAt: localDateTime(offer.endsAt), productIds: [...offer.productIds] })}>Edit</button>{offer.enabled ? <button type="button" className={buttonClass} onClick={() => void setOfferEnabled(offer, false)}>Disable</button> : <button type="button" className={buttonClass} onClick={() => void setOfferEnabled(offer, true)}>Enable</button>}</div></td>
                  </tr>;
                })}{!offers.length ? <tr><td colSpan={6} className="p-8 text-center text-ink/60">No offers yet. Create an offer to schedule a discount.</td></tr> : null}</tbody>
              </table>
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return <div className="card p-6"><p className="text-sm text-ink/65">{label}</p><p className="mt-2 font-display text-4xl text-espresso">{value}</p></div>;
}

function ProductEditor({
  product, categories, media, onChange, onSave, onCancel, onUpload,
}: {
  product: ProductDraft;
  categories: Category[];
  media: MediaItem[];
  onChange: (product: ProductDraft) => void;
  onSave: (event: FormEvent<HTMLFormElement>, product: ProductDraft) => void;
  onCancel: () => void;
  onUpload: (files: FileList | null, callback?: (items: MediaItem[]) => void) => Promise<void>;
}) {
  const [colorsText, setColorsText] = useState(product.colors.map((color) => `${color.name}|${color.hex}`).join("\n"));
  const [sizesText, setSizesText] = useState(product.sizes.join("\n"));
  const [specificationsText, setSpecificationsText] = useState(product.specifications.map((spec) => `${spec.label}: ${spec.value}`).join("\n"));
  const [imagesText, setImagesText] = useState(product.images.join("\n"));
  const [videosText, setVideosText] = useState((product.videoUrls ?? []).join("\n"));
  const update = <K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) => onChange({ ...product, [key]: value });
  const field = "field";

  function submit(event: FormEvent<HTMLFormElement>) {
    const colors: ProductColor[] = colorsText.split("\n").map((line) => line.trim()).filter(Boolean).map((line) => {
      const [name, hex = "#8B5E3C"] = line.split("|");
      return { name: name.trim(), hex: hex.trim() };
    });
    const specifications = specificationsText.split("\n").map((line) => line.trim()).filter(Boolean).map((line) => {
      const [label, ...rest] = line.split(":");
      return { label: label.trim(), value: rest.join(":").trim() };
    });
    const updatedProduct = {
      ...product,
      colors,
      sizes: sizesText.split("\n").map((line) => line.trim()).filter(Boolean),
      specifications,
      images: imagesText.split("\n").map((line) => line.trim()).filter(Boolean),
      videoUrls: videosText.split("\n").map((line) => line.trim()).filter(Boolean),
    };
    onChange(updatedProduct);
    onSave(event, updatedProduct);
  }

  function appendUploaded(items: MediaItem[]) {
    const imageUrls = items.filter((item) => item.media_type === "image").map((item) => item.public_url);
    const videoUrls = items.filter((item) => item.media_type === "video").map((item) => item.public_url);
    if (imageUrls.length) setImagesText((current) => [...current.split("\n").filter(Boolean), ...imageUrls].join("\n"));
    if (videoUrls.length) setVideosText((current) => [...current.split("\n").filter(Boolean), ...videoUrls].join("\n"));
  }

  return (
    <form className="mb-6 border border-sand bg-paper p-5 sm:p-7" onSubmit={submit}>
      <div className="mb-5 flex items-center justify-between gap-4"><h2 className="font-display text-2xl">{product.id ? "Edit product" : "New product"}</h2><button type="button" onClick={onCancel} aria-label="Close product editor"><X className="h-5 w-5" /></button></div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Product name"><input className={field} required value={product.name} onChange={(e) => update("name", e.target.value)} /></Field>
        <Field label="URL slug"><input className={field} required pattern="[a-z0-9-]+" readOnly={Boolean(product.id)} value={product.slug} onChange={(e) => update("slug", e.target.value)} />{product.id ? <span className="mt-1 block text-xs text-ink/55">Existing product URLs are kept unchanged.</span> : null}</Field>
        <Field label="SKU"><input className={field} required value={product.sku} onChange={(e) => update("sku", e.target.value)} /></Field>
        <Field label="Category"><select className={field} value={product.category} onChange={(e) => update("category", e.target.value as Product["category"])}>{categories.map((category) => <option key={category.slug} value={category.slug}>{category.name}</option>)}</select></Field>
        <Field label="Price (EGP)"><input className={field} type="number" min="0" step="0.01" required value={product.price} onChange={(e) => update("price", Number(e.target.value))} /></Field>
        <Field label="Sale price (optional)"><input className={field} type="number" min="0" step="0.01" value={product.discountPrice ?? ""} onChange={(e) => update("discountPrice", e.target.value ? Number(e.target.value) : undefined)} /></Field>
        <Field label="Leather / material"><input className={field} value={product.leatherType} onChange={(e) => update("leatherType", e.target.value)} /></Field>
        <Field label="Stock"><input className={field} type="number" min="0" step="1" value={product.stock} onChange={(e) => update("stock", Number(e.target.value))} /></Field>
        <Field label="Description"><textarea className={`${field} min-h-24`} required value={product.description} onChange={(e) => update("description", e.target.value)} /></Field>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <span className="field-label">Product photos</span>
          <p className="mb-2 text-xs text-ink/60">Choose a cover, replace or remove photos, and add alternate views. The cover appears first in the storefront gallery.</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {imagesText.split("\n").map((url) => url.trim()).filter(Boolean).map((url, index, urls) => (
              <article key={`${url}-${index}`} className="overflow-hidden border border-sand bg-cream">
                <img src={url} alt={`${product.name} photo ${index + 1}`} className="aspect-[4/5] w-full object-cover" />
                <div className="space-y-2 p-2">
                  <p className="truncate text-xs" title={url}>{index === 0 ? "Cover photo" : `Photo ${index + 1}`}</p>
                  <div className="flex flex-wrap gap-2">
                    {index > 0 ? <button type="button" className="text-xs underline" onClick={() => setImagesText([url, ...urls.filter((_, photoIndex) => photoIndex !== index)].join("\n"))}>Make cover</button> : null}
                    <label className="cursor-pointer text-xs underline">Replace<input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(event) => { const files = event.currentTarget.files; void onUpload(files, (items) => { const replacement = items.find((item) => item.media_type === "image")?.public_url; if (replacement) setImagesText((current) => current.split("\n").map((photo, photoIndex) => photoIndex === index ? replacement : photo).join("\n")); }); event.currentTarget.value = ""; }} /></label>
                    <button type="button" className="text-xs text-red-800 underline" onClick={() => setImagesText(urls.filter((_, photoIndex) => photoIndex !== index).join("\n"))}>Remove</button>
                  </div>
                </div>
              </article>
            ))}
          </div>
          {!imagesText.trim() ? <p className="border border-dashed border-sand p-5 text-center text-sm text-ink/60">No product photos yet.</p> : null}
          <Field label="Photo URLs (one per line; first is the cover)"><textarea className={`${field} mt-2 min-h-24`} value={imagesText} onChange={(e) => setImagesText(e.target.value)} /></Field>
          <div className="mt-3 flex flex-wrap gap-2">{media.filter((item) => item.media_type === "image").map((item) => <button key={item.id} type="button" title={`Add ${item.file_name}`} className="border border-sand p-1" onClick={() => setImagesText((value) => [...value.split("\n").filter(Boolean), item.public_url].join("\n"))}><img src={item.public_url} alt={`Add ${item.file_name}`} className="h-12 w-12 object-cover" /></button>)}</div>
        </div>
        <Field label="Product videos (one URL per line)"><textarea className={`${field} min-h-28`} value={videosText} onChange={(e) => setVideosText(e.target.value)} />{media.filter((item) => item.media_type === "video").map((item) => <button key={item.id} type="button" className="mr-2 mt-2 text-xs underline" onClick={() => setVideosText((value) => [...value.split("\n").filter(Boolean), item.public_url].join("\n"))}>{item.file_name}</button>)}</Field>
      </div>
      <div className="mt-4"><label className="field-label">Upload and optimize product photos</label><input className="field" type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple onChange={(e) => { void onUpload(e.target.files, appendUploaded); e.currentTarget.value = ""; }} /></div>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <Field label="Colors (one Name|#HEX per line)"><textarea className={`${field} min-h-24`} value={colorsText} onChange={(e) => setColorsText(e.target.value)} /></Field>
        <Field label="Sizes (one per line)"><textarea className={`${field} min-h-24`} value={sizesText} onChange={(e) => setSizesText(e.target.value)} /></Field>
        <Field label="Specifications (Label: value per line)"><textarea className={`${field} min-h-24`} value={specificationsText} onChange={(e) => setSpecificationsText(e.target.value)} /></Field>
      </div>
      <div className="mt-5 flex flex-wrap gap-x-6 gap-y-3">
        <CheckField label="Featured" checked={product.featured} onChange={(v) => update("featured", v)} />
        <CheckField label="Best seller" checked={product.bestSeller} onChange={(v) => update("bestSeller", v)} />
        <CheckField label="New arrival" checked={product.newArrival} onChange={(v) => update("newArrival", v)} />
        <CheckField label="Published" checked={Boolean(product.published)} onChange={(v) => update("published", v)} />
      </div>
      <div className="mt-6 flex gap-3"><button className="btn btn-primary" type="submit"><Check className="h-4 w-4" />Save product</button><button className="btn btn-secondary" type="button" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}

function OfferEditor({ offer, products, onChange, onSave, onCancel }: {
  offer: OfferDraft;
  products: Product[];
  onChange: (offer: OfferDraft) => void;
  onSave: (event: FormEvent<HTMLFormElement>, offer: OfferDraft) => void;
  onCancel: () => void;
}) {
  const field = "field";
  function toggleProduct(productId: string) {
    const productIds = offer.productIds.includes(productId)
      ? offer.productIds.filter((id) => id !== productId)
      : [...offer.productIds, productId];
    onChange({ ...offer, productIds });
  }

  return (
    <form className="mb-6 border border-sand bg-paper p-5 sm:p-7" onSubmit={(event) => onSave(event, offer)}>
      <div className="mb-5 flex items-center justify-between gap-4"><h3 className="font-display text-xl">{offer.id ? "Edit offer" : "New offer"}</h3><button type="button" onClick={onCancel} aria-label="Close offer editor"><X className="h-5 w-5" /></button></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Offer name"><input className={field} required maxLength={120} value={offer.name} onChange={(event) => onChange({ ...offer, name: event.target.value })} /></Field>
        <Field label="Discount type"><select className={field} value={offer.discountType} onChange={(event) => onChange({ ...offer, discountType: event.target.value as Offer["discountType"] })}><option value="percentage">Percentage</option><option value="fixed">Fixed amount (EGP)</option></select></Field>
        <Field label={offer.discountType === "percentage" ? "Discount (%)" : "Discount (EGP)"}><input className={field} type="number" min="0.01" max={offer.discountType === "percentage" ? 100 : undefined} step="0.01" required value={offer.discountValue} onChange={(event) => onChange({ ...offer, discountValue: Number(event.target.value) })} /></Field>
        <Field label="Start date and time"><input className={field} type="datetime-local" required value={offer.startsAt} onChange={(event) => onChange({ ...offer, startsAt: event.target.value })} /></Field>
        <Field label="End date and time"><input className={field} type="datetime-local" required value={offer.endsAt} onChange={(event) => onChange({ ...offer, endsAt: event.target.value })} /></Field>
        <div className="sm:col-span-2">
          <span className="field-label">Selected products</span>
          <div className="max-h-64 overflow-y-auto border border-sand bg-cream p-3">
            {products.map((product) => <label key={product.id} className="flex items-center gap-3 border-b border-sand/70 py-2 last:border-0"><input type="checkbox" checked={offer.productIds.includes(product.id)} onChange={() => toggleProduct(product.id)} /><span className="flex-1">{product.name}</span><span className="text-xs text-ink/55">EGP {product.price.toLocaleString()}{product.published ? " · Published" : " · Hidden"}</span></label>)}
            {!products.length ? <p className="py-3 text-sm text-ink/60">No products are available.</p> : null}
          </div>
          <p className="mt-1 text-xs text-ink/55">{offer.productIds.length} product{offer.productIds.length === 1 ? "" : "s"} selected. Offers for the same product cannot overlap.</p>
        </div>
      </div>
      <div className="mt-4"><CheckField label="Offer enabled" checked={offer.enabled} onChange={(enabled) => onChange({ ...offer, enabled })} /></div>
      <div className="mt-6 flex gap-3"><button className="btn btn-primary" type="submit" disabled={!offer.productIds.length}><Check className="h-4 w-4" />Save offer</button><button className="btn btn-secondary" type="button" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}

function MediaLibrary({ media, onUpload, onDelete }: {
  media: MediaItem[];
  onUpload: (files: FileList | null) => Promise<void>;
  onDelete: (item: MediaItem) => Promise<void>;
}) {
  return (
    <section>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div><h2 className="font-display text-2xl">Media library</h2><p className="mt-1 text-sm text-ink/65">Images are resized and converted to WebP before cloud upload. Videos are stored in Supabase Storage.</p></div>
        <label className="btn btn-primary cursor-pointer"><Upload className="h-4 w-4" />Upload files<input className="sr-only" type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm,video/quicktime" onChange={(e) => { void onUpload(e.target.files); e.currentTarget.value = ""; }} /></label>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {media.map((item) => (
          <article key={item.id} className="card overflow-hidden">
            <div className="aspect-square bg-sand/40">{item.media_type === "image" ? <img src={item.public_url} alt={item.file_name} className="h-full w-full object-cover" /> : <video src={item.public_url} controls preload="metadata" className="h-full w-full object-cover" />}</div>
            <div className="p-3"><p className="truncate text-sm font-medium" title={item.file_name}>{item.file_name}</p><p className="mt-1 text-xs text-ink/60">{(item.file_size / 1024 / 1024).toFixed(2)} MB · {item.media_type}</p><div className="mt-2 flex gap-3"><button type="button" className="text-xs underline" onClick={() => void navigator.clipboard.writeText(item.public_url)}>Copy URL</button><button type="button" className="text-xs text-red-800 underline" onClick={() => void onDelete(item)}>Delete</button></div></div>
          </article>
        ))}
        {!media.length ? <p className="col-span-full border border-dashed border-sand p-10 text-center text-sm text-ink/60">Your uploaded images and videos will appear here.</p> : null}
      </div>
    </section>
  );
}

function TaxonomyEditor({
  item, kind, categories, onChange, onSave, onCancel,
}: {
  item: TaxonomyDraft;
  kind: "categories" | "collections";
  categories: Category[];
  onChange: (item: TaxonomyDraft) => void;
  onSave: (event: FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
}) {
  return (
    <form onSubmit={onSave} className="mb-6 border border-sand bg-paper p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name"><input className="field" required value={item.name} onChange={(e) => onChange({ ...item, name: e.target.value })} /></Field>
        <Field label="Slug"><input className="field" required pattern="[a-z0-9-]+" readOnly={Boolean(item.editingExisting)} value={item.slug} onChange={(e) => onChange({ ...item, slug: e.target.value })} />{item.editingExisting ? <span className="mt-1 block text-xs text-ink/55">Existing storefront links stay unchanged.</span> : null}</Field>
        <Field label="Description"><textarea className="field min-h-24" value={item.description} onChange={(e) => onChange({ ...item, description: e.target.value })} /></Field>
        <Field label="Image URL"><input className="field" required value={item.image} onChange={(e) => onChange({ ...item, image: e.target.value })} /></Field>
        {kind === "collections" ? <Field label="Product categories in this collection"><select multiple className="field min-h-36" value={item.categories ?? []} onChange={(e) => onChange({ ...item, categories: Array.from(e.target.selectedOptions, (option) => option.value) })}>{categories.map((category) => <option key={category.slug} value={category.slug}>{category.name}</option>)}</select></Field> : null}
        <CheckField label="Published" checked={item.published} onChange={(published) => onChange({ ...item, published })} />
      </div>
      <div className="mt-5 flex gap-3"><button className="btn btn-primary" type="submit">Save</button><button className="btn btn-secondary" type="button" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}

const contentFields: Record<SiteContentKey, { key: string; label: string; multiline?: boolean; lines?: boolean; number?: boolean }[]> = {
  home: [
    { key: "heroTitle", label: "Hero headline" },
    { key: "heroDescription", label: "Hero description", multiline: true },
    { key: "heroImage", label: "Hero image URL" },
    { key: "heroVideoUrl", label: "Optional hero video URL" },
    { key: "heroImageAlt", label: "Hero image description" },
    { key: "heroFacts", label: "Hero highlights (one title | description per line)", lines: true },
    { key: "newsletterTitle", label: "Newsletter headline" },
    { key: "newsletterDescription", label: "Newsletter description", multiline: true },
  ],
  about: [
    { key: "eyebrow", label: "Small heading" },
    { key: "title", label: "Page title" },
    { key: "storyParagraphs", label: "Story paragraphs (separate with a blank line)", lines: true },
    { key: "image", label: "Story image URL" },
    { key: "imageAlt", label: "Story image description" },
    { key: "craftTitle", label: "Craftsmanship heading" },
    { key: "craftDescription", label: "Craftsmanship description", multiline: true },
  ],
  announcement: [
    { key: "message", label: "Announcement text" },
    { key: "linkLabel", label: "Link label" },
  ],
  settings: [
    { key: "name", label: "Store name" },
    { key: "shortName", label: "Short name" },
    { key: "tagline", label: "Tagline" },
    { key: "description", label: "Store description", multiline: true },
    { key: "email", label: "Contact email" },
    { key: "phone", label: "Contact phone" },
    { key: "whatsappNumber", label: "WhatsApp number (international digits)" },
    { key: "address", label: "Address" },
    { key: "hours", label: "Business hours" },
    { key: "instagram", label: "Instagram URL" },
    { key: "instagramHandle", label: "Instagram handle" },
    { key: "facebook", label: "Facebook URL" },
    { key: "tiktok", label: "TikTok URL" },
    { key: "flatShippingRate", label: "Flat shipping (EGP)", number: true },
    { key: "freeShippingThreshold", label: "Free shipping threshold (EGP)", number: true },
  ],
};

function displayContentValue(key: string, value: unknown): string {
  if (key === "heroFacts" && Array.isArray(value)) {
    return value.map((fact) => {
      const item = fact as { title?: string; text?: string };
      return `${item.title ?? ""} | ${item.text ?? ""}`;
    }).join("\n");
  }
  if (key === "storyParagraphs" && Array.isArray(value)) return value.join("\n\n");
  return value == null ? "" : String(value);
}

function parseContentValue(key: string, value: string, number: boolean): unknown {
  if (number) return value === "" ? 0 : Number(value);
  if (key === "heroFacts") return value.split("\n").map((line) => line.trim()).filter(Boolean).map((line) => {
    const [title, ...text] = line.split("|");
    return { title: title.trim(), text: text.join("|").trim() };
  });
  if (key === "storyParagraphs") return value.split(/\n\s*\n/).map((line) => line.trim()).filter(Boolean);
  return value;
}

function ContentEditor({
  row, allContent, published, onSelect, onPublishedChange, onChange, onSave,
}: {
  row: CmsContent;
  allContent: CmsContent[];
  published: boolean;
  onSelect: (key: SiteContentKey) => void;
  onPublishedChange: (published: boolean) => void;
  onChange: (row: CmsContent) => void;
  onSave: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <form onSubmit={onSave} className="max-w-4xl">
      <div className="mb-6">
        <h2 className="font-display text-2xl">Website content</h2>
        <p className="mt-1 text-sm text-ink/65">Edit the words and media displayed on your storefront.</p>
      </div>
      <Field label="Section">
        <select className="field !max-w-sm" value={row.key} onChange={(e) => onSelect(e.target.value as SiteContentKey)}>
          {allContent.map((item) => <option key={item.key} value={item.key}>{item.key === "home" ? "Homepage" : item.key === "about" ? "About us" : item.key === "settings" ? "Contact & store settings" : "Announcement bar"}</option>)}
        </select>
      </Field>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {contentFields[row.key].map((definition) => {
          const value = displayContentValue(definition.key, row.content[definition.key]);
          return (
            <Field key={definition.key} label={definition.label}>
              {definition.multiline || definition.lines ? (
                <textarea
                  className="field min-h-28"
                  value={value}
                  onChange={(e) => onChange({ ...row, content: { ...row.content, [definition.key]: parseContentValue(definition.key, e.target.value, false) } })}
                />
              ) : (
                <input
                  className="field"
                  type={definition.number ? "number" : "text"}
                  min={definition.number ? 0 : undefined}
                  value={value}
                  onChange={(e) => onChange({ ...row, content: { ...row.content, [definition.key]: parseContentValue(definition.key, e.target.value, Boolean(definition.number)) } })}
                />
              )}
            </Field>
          );
        })}
      </div>
      <div className="mt-5"><CheckField label="Show this content on the public website" checked={published} onChange={onPublishedChange} /></div>
      <button className="btn btn-primary mt-6" type="submit"><Check className="h-4 w-4" />Save website content</button>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="field-label">{label}</span>{children}</label>;
}

function CheckField({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return <label className="inline-flex items-center gap-2 text-sm text-espresso"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />{label}</label>;
}
