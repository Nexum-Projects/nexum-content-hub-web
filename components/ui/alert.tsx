import type { HTMLAttributes } from "react";

import { cn } from "@/lib/utils";

export function Alert({ className, ...props }: Readonly<HTMLAttributes<HTMLDivElement>>) {
  return (
    <div
      className={cn("rounded-xl border bg-card px-4 py-3 text-sm text-card-foreground", className)}
      role="alert"
      {...props}
    />
  );
}

export function AlertTitle({ children, className, ...props }: Readonly<HTMLAttributes<HTMLHeadingElement>>) {
  return (
    <h5 className={cn("mb-1 font-medium leading-none", className)} {...props}>
      {children}
    </h5>
  );
}

export function AlertDescription({ className, ...props }: Readonly<HTMLAttributes<HTMLParagraphElement>>) {
  return <div className={cn("text-muted-foreground", className)} {...props} />;
}
