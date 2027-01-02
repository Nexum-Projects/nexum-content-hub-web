"use client";

import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function SortIcon({ order }: Readonly<{ order: "ASC" | "DESC" | null }>) {
  if (order === null) {
    return <ArrowUpDown className="ml-1.5 h-3.5 w-3.5 opacity-60" />;
  }
  const Icon = order === "ASC" ? ArrowUp : ArrowDown;
  return <Icon className="ml-1.5 h-3.5 w-3.5" />;
}

export function SortHeaderButton({
  label,
  field,
  currentOrderBy,
  currentOrder,
  onSort,
  className,
}: Readonly<{
  label: string;
  field: string;
  currentOrderBy: string;
  currentOrder: "ASC" | "DESC";
  onSort: (field: string) => void;
  className?: string;
}>) {
  const active = currentOrderBy === field;
  return (
    <Button
      className={cn("-ml-2 h-8 px-2 text-xs font-medium text-muted-foreground hover:text-foreground", className)}
      onClick={() => onSort(field)}
      type="button"
      variant="ghost"
    >
      <span className="inline-flex items-center">
        {label}
        <SortIcon order={active ? currentOrder : null} />
      </span>
    </Button>
  );
}
