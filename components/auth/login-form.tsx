"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";

import { login } from "@/app/actions/auth";
import { FormSaveActions } from "@/components/forms/form-save-actions";
import { NexumLogo } from "@/components/app/nexum-logo";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim() || !password.trim()) {
      toast.error("Datos incompletos", {
        description: "Introduce correo y contraseña.",
      });
      return;
    }

    setIsLoading(true);
    setError(null);

    const result = await login({ email, password, remember });
    setIsLoading(false);

    if (result.status === "error") {
      const error = result.errors[0];
      toast.error(error?.title ?? "No se pudo iniciar sesión", {
        description: error?.message,
      });
      setError(error?.message ?? "No se pudo iniciar sesión");
      return;
    }

    toast.success("Sesión iniciada", {
      description: "Bienvenido a Nexum Content Hub.",
    });
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="space-y-0 p-5 pb-4 text-center">
        <div className="flex justify-center">
          <NexumLogo className="mb-3 max-h-[180px]" variant="login" />
        </div>
        <CardTitle className="mt-0 text-xl leading-tight">Bienvenido de vuelta</CardTitle>
        <CardDescription className="mt-1.5">Inicia sesión para continuar a Nexum Content Hub</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="email">Correo electrónico</Label>
            <Input
              id="email"
              autoComplete="email"
              disabled={isLoading}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="admin@ejemplo.com"
              type="email"
              value={email}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Contraseña</Label>
            <div className="relative">
              <Input
                id="password"
                autoComplete="current-password"
                className="pr-10"
                disabled={isLoading}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="••••••••"
                type={showPassword ? "text" : "password"}
                value={password}
              />
              <button
                aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                disabled={isLoading}
                onClick={() => setShowPassword((value) => !value)}
                type="button"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div className="flex items-center justify-between gap-3 text-xs">
            <label className="flex items-center gap-2 text-muted-foreground">
              <input
                checked={remember}
                className="h-4 w-4 rounded border-input accent-primary"
                onChange={(event) => setRemember(event.target.checked)}
                type="checkbox"
              />
              <span>Recordarme</span>
            </label>
          </div>
          <FormSaveActions fullWidthSubmit isSubmitting={isLoading} submitLabel="Iniciar sesión" />

          <p className="text-center text-xs text-muted-foreground">
            ¿No tienes una cuenta?{" "}
            <span className="font-medium text-primary">Contacta al administrador</span>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
