import type { DashboardData } from "@/app/actions/content";

type ActivityItem = { id: string; text: string; at: string };

/** Últimos registros modificados, con su fecha real. */
export function recentActivity(data: DashboardData | null): ActivityItem[] {
  if (!data) {
    return [];
  }

  const entries = [
    ...data.products.map((item) => ({ kind: "Producto", name: item.name, item })),
    ...data.events.map((item) => ({ kind: "Evento", name: item.title, item })),
    ...data.banners.map((item) => ({ kind: "Banner", name: item.title, item })),
    ...data.awards.map((item) => ({ kind: "Logro", name: item.title, item })),
  ];

  return entries
    .flatMap(({ kind, name, item }) => {
      const at = item.updatedAt ?? item.createdAt;
      return at ? [{ id: `${kind}-${item.id}`, text: `${kind}: ${name}`, at }] : [];
    })
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, 5);
}

/** El dominio se guarda como texto libre: solo se enlaza si es un sitio http(s), como «ejemplo.com» o «https://ejemplo.com». */
export function siteUrl(domain?: string | null) {
  const value = domain?.trim() ?? "";
  const url = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  if (!URL.canParse(url)) {
    return null;
  }

  const { hostname, username, password } = new URL(url);
  return /^[^.]+(\.[^.]+)+$/.test(hostname) && !username && !password ? url : null;
}
