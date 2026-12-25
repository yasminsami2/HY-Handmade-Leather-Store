import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <Link href="/" aria-label="HY Handmade Leather Products, home" className={cn("block shrink-0", className)}>
      <Image
        src="/logo/hy-handmade-logo.png"
        alt=""
        width={675}
        height={525}
        priority
        className={cn("h-auto", light ? "w-44 rounded-[2px] shadow-sm" : "w-[96px]")}
      />
    </Link>
  );
}
