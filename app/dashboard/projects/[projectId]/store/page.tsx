import { getProjectSummary } from "@/app/actions/content";
import { fetchStoreProducts } from "@/app/actions/content/store";
import { StoreProductsClient } from "@/components/store/store-products-client";
import { Card, CardContent } from "@/components/ui/card";

export default async function StorePage({ params }: Readonly<{ params: Promise<{ projectId: string }> }>) {
  const { projectId } = await params;
  const [projectResult, productsResult] = await Promise.all([getProjectSummary(projectId), fetchStoreProducts(projectId)]);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Card className="rounded-xl border bg-card shadow-sm">
        <CardContent className="p-6">
          <p className="text-sm text-muted-foreground">{projectResult.status === "success" ? projectResult.data.name : "Proyecto"}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Tienda</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Define las presentaciones a la venta de cada producto, con su precio y sus existencias. Nada de esto se publica
            todavía en el sitio.
          </p>
        </CardContent>
      </Card>

      {productsResult.status === "success" ? (
        <StoreProductsClient products={productsResult.data} projectId={projectId} />
      ) : (
        <p className="rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive" role="alert">
          No se pudieron cargar los productos. {productsResult.errors[0]?.title}. {productsResult.errors[0]?.message}
        </p>
      )}
    </div>
  );
}
