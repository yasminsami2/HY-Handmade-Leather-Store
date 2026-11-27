import { CartPageContent } from "@/components/cart/CartPageContent";
import { getSiteContent } from "@/services/siteContentService";

export default async function CartPage() {
  const settings = await getSiteContent("settings");
  return <CartPageContent shippingSettings={settings} />;
}
