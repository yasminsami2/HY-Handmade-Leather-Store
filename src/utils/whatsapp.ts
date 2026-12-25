import { siteConfig } from "@/lib/site";

const canonicalPublicOrigin = "https://hy-handmade-leather-store.vercel.app";

export function buildWhatsAppLink(message?: string, whatsappNumber: string = siteConfig.contact.whatsappNumber): string {
  const base = `https://wa.me/${whatsappNumber}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function buildPublicProductUrl(slug: string): string {
  const canonicalUrl = new URL(canonicalPublicOrigin);
  let origin = canonicalUrl.origin;
  try {
    const configuredUrl = new URL(siteConfig.url);
    if (configuredUrl.hostname === canonicalUrl.hostname) {
      origin = configuredUrl.origin;
    }
  } catch {
    // Use the canonical public URL when an environment override is invalid.
  }
  return new URL(`/products/${encodeURIComponent(slug)}`, origin).toString();
}

export function buildProductWhatsAppMessage({
  productName,
  productUrl,
  color,
  size,
  quantity,
}: {
  productName: string;
  productUrl: string;
  color: string;
  size: string;
  quantity: number;
}): string {
  return [
    "Hello HY, I would like to order:",
    `Product: ${productName}`,
    `Selected options: Color: ${color}; Size: ${size}`,
    `Quantity: ${quantity}`,
    `Product URL: ${productUrl}`,
  ].join("\n");
}

export function buildTelLink(phone: string): string {
  return `tel:${phone.replace(/\s/g, "")}`;
}
