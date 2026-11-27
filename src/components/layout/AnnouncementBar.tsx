import { buildWhatsAppLink } from "@/utils/whatsapp";

export function AnnouncementBar({
  content,
  whatsappNumber,
}: {
  content: { message: string; linkLabel: string };
  whatsappNumber: string;
}) {
  return (
    <div className="bg-espresso text-cream">
      <div className="container-page flex min-h-10 flex-wrap items-center justify-center gap-x-6 gap-y-1 py-2 text-center text-sm">
        <p>{content.message}</p>
        <a
          href={buildWhatsAppLink("Hello HY, I have a question about your leather products.", whatsappNumber)}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-4 hover:text-sand"
        >
          {content.linkLabel}
        </a>
      </div>
    </div>
  );
}
