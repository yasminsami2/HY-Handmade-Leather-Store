/**
 * Single source of truth for brand and contact settings.
 * A future admin "Settings" screen can replace this with values from a database.
 */
export const siteConfig = {
  name: "HY Handmade Leather Products",
  shortName: "HY",
  tagline: "Crafted by Hand. Made to Last.",
  description:
    "Handmade genuine leather bags, wallets, belts and accessories, crafted in Egypt with attention to every detail.",
  url:
    process.env.NEXT_PUBLIC_SITE_URL ??
    "https://hy-handmade-leather-store.vercel.app",
  currency: "EGP",
  locale: "en-EG",
  contact: {
    email: "hyhandemade@gmail.com",
    phone: "+20 10 95789460",
    whatsappNumber: "201095789460",
    address: "Egypt",
    hours: "Daily, 10:00 – 20:00",
  },
  social: {
    instagram: "https://www.instagram.com/hy_handmade_leather?hvrq=OGFidG5ndDJ1dG5p",
    instagramHandle: "@hy_handmade_leather",
    facebook: "https://www.facebook.com/share/1MgMiv6z2d/",
    tiktok: "https://www.tiktok.com/@hy_handmade_leather?_r=1&_t=ZS-9CI2Uyx0HXY",
  },
  shipping: {
    flatRate: 60,
    freeShippingThreshold: 2500,
  },
} as const;

export type SiteConfig = typeof siteConfig;
