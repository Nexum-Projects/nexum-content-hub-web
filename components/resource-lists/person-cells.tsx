import { Badge } from "@/components/ui/badge";

export const STATUS_OPTIONS = [
  ["active", "Activo"],
  ["inactive", "Inactivo"],
] as const;

export function PersonCell({ name, avatar }: Readonly<{ name: string; avatar?: string | null }>) {
  return (
    <div className="flex items-center gap-3">
      <div className="relative grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-primary text-xs font-semibold text-primary-foreground">
        {avatar ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL remota del CMS
          <img alt={`Avatar de ${name}`} className="absolute inset-0 h-full w-full object-cover" src={avatar} />
        ) : (
          name.slice(0, 1).toUpperCase()
        )}
      </div>
      <span className="font-medium">{name}</span>
    </div>
  );
}

export function activeBadge(isActive?: boolean) {
  return isActive === false ? <Badge variant="destructive">Inactivo</Badge> : <Badge variant="success">Activo</Badge>;
}
