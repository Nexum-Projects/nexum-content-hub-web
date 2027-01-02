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
  "User cannot manage this project": {
    title: "Sin permiso",
    description: "Solo el propietario del proyecto o un super administrador pueden hacer este cambio.",
  },
  "User does not have access to this project": {
    title: "Sin acceso al proyecto",
    description: "Ya no eres miembro de este proyecto. Pide acceso al propietario.",
  },
  "Module is not included in the project plan": {
    title: "Módulo fuera del plan",
    description: "El plan del proyecto ya no incluye este módulo. Recarga la página.",
  },
  "Module is not available yet": {
    title: "Módulo no disponible",
    description: "Este módulo todavía está en desarrollo y no se puede encender.",
  },
  "Reservation is already cancelled": {
    title: "Ya estaba cancelada",
    description: "Alguien canceló esta reserva antes. Recarga la página.",
  },
  "Only reservations that need attention can be confirmed": {
    title: "No se puede confirmar",
    description: "La reserva ya no está pendiente de revisión. Recarga la página.",
  },
  "Only confirmed reservations have a confirmation email": {
    title: "No se puede enviar",
    description: "El correo de confirmación solo existe para reservas confirmadas.",
  },
  "Email could not be sent": {
    title: "El correo no salió",
    description: "El servicio de correo no responde. Intenta de nuevo en unos minutos.",
  },
  "Payment gateway is not available": {
    title: "Recurrente no responde",
    description: "No se pudo consultar el pago. Intenta de nuevo en unos minutos.",
  },
  "Project not found": {
    title: "Proyecto no encontrado",
    description: "El proyecto no existe o fue desactivado.",
  },
  "User not found": {
    title: "Usuario no encontrado",
    description: "No existe ningún usuario con ese identificador en la plataforma.",
  },
};

const INCOMPLETE_MODULE = "Module configuration is incomplete: ";
const moduleSettings: Record<string, string> = {
  price: "precio",
  slots: "horarios",
  terms: "condiciones",
  paymentGateway: "cobro en línea",
  antibot: "verificación contra bots",
  email: "envío de correos",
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

      if (message.startsWith(INCOMPLETE_MODULE)) {
        const missing = message.slice(INCOMPLETE_MODULE.length).split(", ");
        return {
          title: "Falta configuración",
          description: `Para encender el módulo falta: ${missing.map((name) => moduleSettings[name] ?? name).join(", ")}.`,
        };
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
