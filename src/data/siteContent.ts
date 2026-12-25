export const defaultSiteContent = {
  home: {
    heroTitle: "Crafted by Hand. Made to Last.",
    heroDescription:
      "Discover timeless handmade leather pieces, carefully crafted with genuine leather and attention to every detail.",
    heroImage: "/images/hero/hero.jpg",
    heroVideoUrl: "",
    heroImageAlt: "A handmade full-grain leather tote bag on a wooden workbench",
    heroFacts: [
      { title: "Full-grain leather", text: "Cut from whole hides" },
      { title: "Hand-stitched", text: "Waxed thread, one pair of hands" },
      { title: "Delivered in Egypt", text: "Pay on delivery" },
    ],
    newsletterTitle: "New pieces, first.",
    newsletterDescription: "Join the list for new arrivals and small-batch releases. No spam, only leather.",
  },
  about: {
    eyebrow: "Our story",
    title: "Made slowly, on purpose.",
    storyParagraphs: [
      "HY began with a simple idea: a bag or wallet should get better the longer you own it. We choose each hide by hand, cut it ourselves, and stitch every seam with waxed thread.",
      "No shortcuts, no filler materials. Just honest leather, finished edge by edge, made to be carried for years and repaired rather than replaced.",
    ],
    image: "/images/story/workshop.jpg",
    imageAlt: "A craftsman stitching a leather wallet by hand",
    craftTitle: "Crafted by hand in Egypt",
    craftDescription:
      "From selecting full-grain and vegetable-tanned hides to burnishing the last edge, each piece is made with care in small batches.",
  },
  announcement: {
    message: "Free delivery across Egypt on orders over EGP 2,500",
    linkLabel: "Order on WhatsApp",
  },
  settings: {
    name: "HY Handmade Leather Products",
    shortName: "HY",
    tagline: "Crafted by Hand. Made to Last.",
    description:
      "Handmade genuine leather bags, wallets, belts and accessories, crafted in Egypt with attention to every detail.",
    email: "hyhandemade@gmail.com",
    phone: "+20 10 95789460",
    whatsappNumber: "201095789460",
    address: "Egypt",
    hours: "Daily, 10:00 – 20:00",
    instagram: "https://www.instagram.com/hy_handmade_leather?hvrq=OGFidG5ndDJ1dG5p",
    instagramHandle: "@hy_handmade_leather",
    facebook: "https://www.facebook.com/share/1MgMiv6z2d/",
    tiktok: "https://www.tiktok.com/@hy_handmade_leather?_r=1&_t=ZS-9CI2Uyx0HXY",
    flatShippingRate: 60,
    freeShippingThreshold: 2500,
  },
} as const;

export type SiteContentKey = keyof typeof defaultSiteContent;
