import Image from "next/image";

import { cn } from "@/lib/utils";

/** Logo completo en pantalla de acceso (`public/images/image_1.png`). */
const SRC_LOGIN = "/images/image_1.png";
/** Marca en panel interno (`public/images/image_2.png`). */
const SRC_APP = "/images/image_2.png";

const ICONS = {
  compact: { className: "h-14 w-14 shrink-0 rounded-lg object-contain", height: 56, width: 56, sizes: "56px" },
  sm: { className: "h-8 w-auto max-w-[2rem] shrink-0 object-contain object-left", height: 32, width: 46, sizes: "88px" },
  default: { className: "h-11 w-auto max-w-[2.75rem] shrink-0 object-contain object-left", height: 44, width: 60, sizes: "104px" },
};

export function NexumLogo({
  variant = "app",
  compact = false,
  size = "default",
  className,
}: Readonly<{
  /** `login`: asset de login. `app`: asset para sidebar / cabecera interna. */
  variant?: "login" | "app";
  compact?: boolean;
  /** `sm` para sidebar (icono ~64px de alto). */
  size?: "default" | "sm";
  className?: string;
}>) {
  if (variant === "login") {
    return (
      <div className={cn("flex w-full justify-center", className)}>
        <Image
          alt="Nexum Content Hub"
          className="mx-auto block h-auto w-auto max-h-[220px] max-w-[min(100%,420px)] object-contain sm:max-w-[480px]"
          height={200}
          loading="eager"
          priority
          sizes="(max-width: 640px) 90vw, 480px"
          src={SRC_LOGIN}
          style={{ width: "auto", height: "auto" }}
          width={480}
        />
      </div>
    );
  }

  const icon = ICONS[compact ? "compact" : size];
  const isSmall = size === "sm";

  return (
    <div aria-label="Nexum Content Hub" className={cn("flex items-center gap-3", className)}>
      <Image
        alt=""
        className={icon.className}
        height={icon.height}
        loading="eager"
        priority
        sizes={icon.sizes}
        src={SRC_APP}
        style={{ width: "auto", height: "auto" }}
        width={icon.width}
      />
      {compact ? null : (
        <div className="min-w-0 flex-1 leading-tight">
          <p className={cn("truncate font-semibold tracking-tight text-foreground", isSmall ? "text-lg" : "text-base")}>Nexum</p>
          <p className={cn("mt-0.5 truncate text-muted-foreground", isSmall ? "text-sm" : "text-xs")}>Content Hub</p>
        </div>
      )}
    </div>
  );
}
