import { CartPageContent } from "@/components/cart/CartPageContent";
import { defaultSiteContent } from "@/data/siteContent";
import { getSiteContent } from "@/services/siteContentService";

export default async function CartPage() {
  // Shipping copy is optional CMS content. A catalog/network failure must not
  // prevent a customer's locally saved cart from rendering.
  const settings = await getSiteContent("settings").catch((error: unknown) => {
    console.error("[cart] Optional settings unavailable; using default shipping settings.", error);
    return defaultSiteContent.settings;
  });
  return <CartPageContent shippingSettings={settings} />;
}
