import { siteConfig } from "@/lib/site";

export function buildWhatsAppLink(message?: string, whatsappNumber = siteConfig.contact.whatsappNumber): string {
  const base = `https://wa.me/${whatsappNumber}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function buildTelLink(phone: string): string {
  return `tel:${phone.replace(/\s/g, "")}`;
}
