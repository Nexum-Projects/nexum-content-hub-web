import { Calendar, Clock, ExternalLink, ImagePlus, Trophy, Utensils } from "lucide-react";

import { getProjectContent, getProjectDashboardSummary } from "@/app/actions/content";
import type { DashboardData } from "@/app/actions/content";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ListDateTimeGT } from "@/components/resource-lists/list-datetime-gt";

function StatCard({ icon: Icon, label, value, tone }: { icon: typeof ImagePlus; label: string; value: number; tone: string }) {
  return (
    <Card>
      <CardContent className="flex items-center justify-between p-4">
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="mt-2 text-2xl font-semibold leading-7">{value}</p>
          <p className="text-xs text-muted-foreground">Registros</p>
        </div>
        <div className={`grid h-10 w-10 place-items-center rounded-xl ${tone}`}>
          <Icon className="h-5 w-5" />
        </div>
      </CardContent>
    </Card>
  );
}

type ActivityItem = { id: string; text: string; at: string };

/** Últimos registros modificados, con su fecha real. */
function recentActivity(data: DashboardData | null): ActivityItem[] {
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

/** El dominio se guarda como texto libre («ejemplo.com»): solo se enlaza si da una URL http(s) válida. */
function siteUrl(domain?: string | null) {
  const value = domain?.trim();
  if (!value) {
    return null;
  }

  const url = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  return URL.canParse(url) ? url : null;
}

export default async function ProjectOverviewPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const [result, summaryResult] = await Promise.all([
    getProjectContent(projectId),
    getProjectDashboardSummary(projectId),
  ]);
  const data = result.status === "success" ? result.data : null;
  const project = data?.selectedProject ?? null;
  const summary =
    summaryResult.status === "success"
      ? summaryResult.data
      : {
          banners: data?.banners.length ?? 0,
          products: data?.products.length ?? 0,
          events: data?.events.length ?? 0,
          awards: data?.awards.length ?? 0,
        };
  const activity = recentActivity(data);
  const publicUrl = siteUrl(project?.domain);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {result.status === "error" && (
        <Card className="border-warning/40 bg-warning/10">
          <CardContent className="p-4 text-sm text-warning">
            {result.errors[0]?.title}: {result.errors[0]?.message}
          </CardContent>
        </Card>
      )}
      {summaryResult.status === "error" && (
        <Card className="border-warning/40 bg-warning/10">
          <CardContent className="p-4 text-sm text-warning">
            {summaryResult.errors[0]?.title}: {summaryResult.errors[0]?.message}. Se muestra un resumen calculado localmente.
          </CardContent>
        </Card>
      )}

      <section>
        <h1 className="text-2xl font-semibold leading-7">{project?.name ?? "Proyecto"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">Dashboard del proyecto y accesos rápidos.</p>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={ImagePlus} label="Banners" tone="bg-blue-500/10 text-blue-500" value={summary.banners} />
        <StatCard icon={Utensils} label="Productos" tone="bg-emerald-500/10 text-emerald-500" value={summary.products} />
        <StatCard icon={Calendar} label="Eventos" tone="bg-orange-500/10 text-orange-500" value={summary.events} />
        <StatCard icon={Trophy} label="Logros" tone="bg-yellow-500/10 text-yellow-500" value={summary.awards} />
      </section>

      <section className="grid gap-4 lg:grid-cols-[1fr_0.8fr]">
        <Card>
          <CardHeader>
            <CardTitle>Actividad reciente</CardTitle>
            <CardDescription>Últimos cambios del proyecto.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {activity.length === 0 && (
              <p className="text-sm text-muted-foreground">Todavía no hay cambios que mostrar.</p>
            )}
            {activity.map((item) => (
              <div className="flex items-center gap-3 rounded-lg border p-3 text-sm" key={item.id}>
                <Clock className="h-4 w-4 shrink-0 text-primary" />
                <span className="min-w-0 flex-1 truncate">{item.text}</span>
                <ListDateTimeGT value={item.at} />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Vista previa del sitio</CardTitle>
            <CardDescription>{project?.domain || project?.slug}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-xl border bg-[linear-gradient(135deg,#0f172a,#2563eb)] p-5 text-white">
              <div className="mb-20 flex items-center justify-between">
                <span className="font-semibold">{project?.name ?? "Proyecto"}</span>
              </div>
              <p className="text-2xl font-semibold">Contenido listo para publicar</p>
              <p className="mt-2 text-sm text-white/80">Banners, menú, eventos y logros conectados al proyecto.</p>
              {publicUrl ? (
                <Button asChild className="mt-5 bg-white text-slate-950 hover:bg-white/90">
                  <a href={publicUrl} rel="noopener noreferrer" target="_blank">
                    Ver sitio web
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </Button>
              ) : (
                <p className="mt-5 text-sm text-white/80">Este proyecto no tiene un dominio configurado.</p>
              )}
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
