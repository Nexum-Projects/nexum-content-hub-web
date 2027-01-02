"use client";

import type { ProjectMember, User } from "@/app/actions/content";
import { deleteProjectMember } from "@/app/actions/content/delete-entities";
import {
  EmptyRow,
  FilterSelect,
  ListFooter,
  ListToolbar,
  SortableHead,
  TableFrame,
} from "@/components/project-lists/list-controls";
import { useListFilters } from "@/components/project-lists/use-list-filters";
import { ListDateTimeGT } from "@/components/resource-lists/list-datetime-gt";
import { activeBadge, PersonCell, STATUS_OPTIONS } from "@/components/resource-lists/person-cells";
import { ResourceRowActions } from "@/components/resource-lists/resource-row-actions";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  ACTIVE_STATUSES,
  compareActive,
  compareDate,
  compareText,
  matchesStatus,
  matchesText,
  paginateItems,
} from "@/lib/client-list";
import { resolveAvatarUrl } from "@/lib/utils";
import { humanizeProjectMemberRole } from "@/utils/helpers/humanize-enum";

export type ProjectMemberRow = {
  member: ProjectMember;
  user: User | null;
};

const ROLE_OPTIONS = (["OWNER", "ADMIN", "MARKETING"] as const).map(
  (role) => [role, humanizeProjectMemberRole(role)] as const,
);

const ROLE_BADGES: Partial<Record<ProjectMember["role"], "default" | "secondary">> = {
  OWNER: "default",
  ADMIN: "secondary",
};

const COMPARATORS: Record<string, (a: ProjectMemberRow, b: ProjectMemberRow) => number> = {
  name: (a, b) => compareText(a.user?.name, b.user?.name),
  email: (a, b) => compareText(a.user?.email, b.user?.email),
  role: (a, b) => compareText(humanizeProjectMemberRole(a.member.role), humanizeProjectMemberRole(b.member.role)),
  isActive: (a, b) => compareActive(a.member.isActive, b.member.isActive),
  createdAt: (a, b) => compareDate(a.member.createdAt, b.member.createdAt),
};

function displayName({ member, user }: ProjectMemberRow) {
  return user?.name?.trim() || (member.userId ? `Usuario ${member.userId.slice(0, 8)}…` : "—");
}

export function ProjectMembersListClient({ projectId, rows }: Readonly<{ projectId: string; rows: ProjectMemberRow[] }>) {
  const basePath = `/dashboard/projects/${projectId}/members`;
  const list = useListFilters({
    basePath,
    defaultOrderBy: "name",
    filters: { mrole: null, mstatus: ACTIVE_STATUSES },
    sortFields: Object.keys(COMPARATORS),
  });
  const { mrole, mstatus } = list.values;
  const direction = list.order === "ASC" ? 1 : -1;

  const matches = rows
    .filter(
      ({ member, user }) =>
        matchesText(list.query, [user?.name, user?.email, humanizeProjectMemberRole(member.role), member.userId]) &&
        (mrole === "all" || member.role === mrole) &&
        matchesStatus(mstatus, member.isActive),
    )
    .sort((a, b) => direction * COMPARATORS[list.orderBy](a, b));
  const { pageItems, meta } = paginateItems(matches, list.searchParams);

  return (
    <div className="space-y-4">
      <ListToolbar list={list} placeholder="Buscar por nombre, correo, rol o ID…">
        <FilterSelect label="Rol en el proyecto" list={list} name="mrole" options={ROLE_OPTIONS} />
        <FilterSelect label="Estado" list={list} name="mstatus" options={STATUS_OPTIONS} />
      </ListToolbar>

      <TableFrame>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <SortableHead field="name" label="Usuario" list={list} />
              <SortableHead field="email" label="Correo" list={list} />
              <SortableHead field="role" label="Rol" list={list} />
              <SortableHead field="isActive" label="Estado" list={list} />
              <SortableHead field="createdAt" label="Creación" list={list} />
              <TableHead className="w-[120px] text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pageItems.length === 0 ? <EmptyRow colSpan={6} /> : null}
            {pageItems.map((row) => {
              const { member, user } = row;
              return (
                <TableRow className="text-sm" key={member.id}>
                  <TableCell>
                    <PersonCell avatar={user && resolveAvatarUrl(user)} name={displayName(row)} />
                  </TableCell>
                  <TableCell className="text-muted-foreground">{user?.email ?? "—"}</TableCell>
                  <TableCell>
                    <Badge variant={ROLE_BADGES[member.role] ?? "outline"}>{humanizeProjectMemberRole(member.role)}</Badge>
                  </TableCell>
                  <TableCell>{activeBadge(member.isActive)}</TableCell>
                  <TableCell>
                    <ListDateTimeGT value={member.createdAt} />
                  </TableCell>
                  <TableCell className="text-right">
                    <ResourceRowActions
                      deleteConfirmActionLabel="Quitar del proyecto"
                      deleteConfirmMessage="El usuario dejará de tener acceso a este proyecto."
                      deleteConfirmTitle="¿Quitar a este miembro del proyecto?"
                      deleteSuccessMessage="Miembro quitado del proyecto correctamente."
                      editHref={`${basePath}/${member.id}/edit`}
                      onDelete={() => deleteProjectMember(projectId, member.id)}
                      viewHref={`${basePath}/${member.id}`}
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableFrame>

      <ListFooter entityLabel="miembros" list={list} meta={meta} />
    </div>
  );
}
