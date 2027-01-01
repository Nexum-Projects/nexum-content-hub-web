import type { Project, User } from "@/app/actions/content";

export const fallbackProjects: Project[] = [
  { id: "demo-cafe", name: "Café de Reyes", slug: "cafe-de-reyes", domain: "cafedereyes.com", isActive: true },
  { id: "demo-terraza", name: "Restaurante La Terraza", slug: "la-terraza", domain: "laterraza.com", isActive: true },
  { id: "demo-hotel", name: "Hotel del Lago", slug: "hotel-del-lago", domain: "hoteldellago.com", isActive: true },
];

export const fallbackUsers: User[] = [
  { id: "1", name: "Daniel Martinez", email: "daniel@nexum.dev", platformRole: "SUPER_ADMIN", isActive: true },
  { id: "2", name: "Editor Café de Reyes", email: "editor@cafedereyes.com", platformRole: "USER", isActive: true },
];
