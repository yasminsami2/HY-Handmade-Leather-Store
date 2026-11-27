import { CheckoutForm } from "@/components/cart/CheckoutForm";
import { getSiteContent } from "@/services/siteContentService";

export default async function CheckoutPage() {
  const settings = await getSiteContent("settings");
  return <CheckoutForm shippingSettings={settings} whatsappNumber={settings.whatsappNumber} />;
}
