import * as React from "react";

import { cn } from "@/lib/utils";

export function Label({ children, className, htmlFor, ...props }: Readonly<React.LabelHTMLAttributes<HTMLLabelElement>>) {
  return (
    <label className={cn("text-sm font-medium leading-none text-foreground", className)} htmlFor={htmlFor} {...props}>
      {children}
    </label>
  );
}
