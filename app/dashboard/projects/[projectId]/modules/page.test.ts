import { expect, it, vi } from "vitest";

import { assertCanViewProjectMembers } from "@/app/actions/content/can-view-project-members";
import { getProjectModules } from "@/app/actions/content/modules";

import ProjectModulesPage from "./page";

vi.mock("@/app/actions/content", () => ({ getProjectSummary: vi.fn() }));
vi.mock("@/app/actions/content/can-view-project-members", () => ({ assertCanViewProjectMembers: vi.fn() }));
vi.mock("@/app/actions/content/modules", () => ({ getProjectModules: vi.fn() }));
vi.mock("@/components/project-modules/project-modules-form", () => ({ ProjectModulesForm: () => null }));

it("no carga los módulos si el usuario no puede administrarlos", async () => {
  vi.mocked(assertCanViewProjectMembers).mockRejectedValue(new Error("NEXT_REDIRECT"));

  await expect(ProjectModulesPage({ params: Promise.resolve({ projectId: "p1" }) })).rejects.toThrow("NEXT_REDIRECT");
  expect(getProjectModules).not.toHaveBeenCalled();
});
