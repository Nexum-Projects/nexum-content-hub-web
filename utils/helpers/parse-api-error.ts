import { unstable_rethrow } from "next/navigation";

export type HumanizedError = {
  title: string;
  description: string;
};

type ApiErrorResponse = {
  code?: string | { name?: string };
  message?: string;
  statusCode?: number;
  type?: string;
  details?: Record<string, unknown>;
};

function formatFieldErrors(details?: Record<string, unknown>): string | undefined {
  const fieldErrors = details?.fieldErrors;
  if (!fieldErrors || typeof fieldErrors !== "object") {
    return undefined;
  }

  return Object.entries(fieldErrors as Record<string, string>)
    .map(([field, msg]) => `${field}: ${msg}`)
    .join(" · ");
}

const knownMessages: Record<string, HumanizedError> = {
  "Invalid credentials": {
    title: "Credenciales inválidas",
    description: "El correo o la contraseña no coinciden.",
  },
  "User account is inactive": {
    title: "Cuenta inactiva",
    description: "Tu cuenta está inactiva. Contacta al administrador.",
  },
  "User account is not verified": {
    title: "Cuenta no verificada",
    description: "Confirma tu correo antes de iniciar sesión.",
  },
  "Email already exists": {
    title: "Correo en uso",
    description: "Ya existe una cuenta con ese correo electrónico.",
  },
  "Invalid or expired JWT token.": {
    title: "Sesión vencida",
    description: "Tu sesión expiró. Inicia sesión nuevamente.",
  },
  "Invalid or expired reset token": {
    title: "Enlace expirado",
    description: "El enlace de recuperación no es válido o ya caducó. Solicita uno nuevo.",
  },
  "Resource is not included in the project plan": {
    title: "Sin acceso",
    description: "El plan del proyecto no incluye esta sección.",
  },
  "User does not have permission on this resource": {
    title: "Sin permiso",
    description: "No tienes permiso sobre esta sección. Pide acceso al propietario del proyecto.",
  },
  "Plan is assigned to active projects": {
    title: "Plan en uso",
    description: "No se puede eliminar: hay proyectos activos que usan este plan.",
  },
  "Plan name already exists": {
    title: "Nombre en uso",
    description: "Ya existe un plan con ese nombre (también cuentan los planes eliminados).",
  },
  "Plan is required": {
    title: "Falta el plan",
    description: "Selecciona un plan para el proyecto.",
  },
  "Plan not found": {
    title: "Plan no encontrado",
    description: "El plan no existe o fue eliminado.",
  },
  "Some resources are not included in the project plan": {
    title: "Recursos fuera del plan",
    description: "Algunas secciones ya no están en el plan del proyecto. Recarga la página.",
  },
  "Owner permissions cannot be changed": {
    title: "No permitido",
    description: "Los permisos de un propietario no se editan: tiene acceso total.",
  },
  "variant name already exists in this product": {
    title: "Nombre en uso",
    description: "Este producto ya tiene una presentación con ese nombre.",
  },
  "sku already exists in this project": {
    title: "SKU en uso",
    description: "Otra presentación de la tienda ya usa ese SKU.",
  },
  "Variant not found": {
    title: "La presentación ya no existe",
    description: "Otra persona la quitó. Cierra este formulario para ver la lista actual.",
  },
  "Product not found": {
    title: "El producto ya no existe",
    description: "Otra persona lo quitó. Cierra este formulario para ver la lista actual.",
  },
  "menu items are not sold in the store": {
    title: "Producto del menú",
    description: "Los productos del menú no se venden en la tienda.",
  },
  "Unique constraint violation on a field": {
    title: "Dato en uso",
    description: "Ya existe otro registro con ese nombre o código.",
  },
  "product has store variants": {
    title: "El producto está en la tienda",
    description: "Quita sus presentaciones en Tienda antes de convertirlo en un producto del menú.",
  },
  "stock is not enough": {
    title: "Existencias insuficientes",
    description: "No puedes retirar más unidades de las que hay. Recarga la página para ver las existencias actuales.",
  },
  "User not found": {
    title: "Usuario no encontrado",
    description: "No existe ningún usuario con ese identificador en la plataforma.",
  },
};

export function parseApiError(error: unknown): HumanizedError {
  // Los redirect de Next.js (por ejemplo, sesión rechazada en baseAxios) no son errores de la API: se relanzan.
  unstable_rethrow(error);

  if (typeof error === "string") {
    return knownMessages[error] ?? { title: "Error", description: error };
  }

  if (error instanceof Error && error.message) {
    return {
      title: "No se pudo completar la acción",
      description: error.message,
    };
  }

  if (error && typeof error === "object") {
    const apiError = error as ApiErrorResponse;
    const fieldErrorText = formatFieldErrors(apiError.details);
    const code =
      typeof apiError.code === "string"
        ? apiError.code
        : typeof apiError.code === "object" && apiError.code?.name
          ? apiError.code.name
          : undefined;
    const message = apiError.message ?? fieldErrorText ?? code;

    if (message && knownMessages[message]) {
      return knownMessages[message];
    }

    if (message) {
      if (message.startsWith("Email already exists")) {
        return knownMessages["Email already exists"];
      }

      if (message === "Data integrity violation" || code === "CONFLICT_DATA_INTEGRITY_VIOLATION") {
        return {
          title: "No se pudo guardar",
          description:
            "Los datos no cumplen las reglas de la base de datos. Si acabas de actualizar los tipos de producto, ejecuta las migraciones del API (V8) y reinicia el backend.",
        };
      }

      return {
        title:
          apiError.statusCode === 401
            ? "No autorizado"
            : apiError.statusCode === 403
              ? "Sin permiso"
              : "No se pudo completar la acción",
        description: fieldErrorText ?? message,
      };
    }
  }

  return {
    title: "Error inesperado",
    description: "Intenta nuevamente en unos segundos.",
  };
}
