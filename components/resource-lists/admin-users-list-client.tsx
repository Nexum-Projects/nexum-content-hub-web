"use client";

import type { User } from "@/app/actions/content";
import { deleteUser } from "@/app/actions/content/delete-entities";
import {
  EmptyRow,
  FilterSelect,
  ListFooter,
  ListToolbar,
  SortableHead,
  TableFrame,
} from "@/components/project-lists/list-controls";
import { useListFilters } from "@/components/project-lists/use-list-filters";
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
import { humanizePlatformRole } from "@/utils/helpers/humanize-enum";

import { ListDateTimeGT } from "./list-datetime-gt";
import { activeBadge, PersonCell, STATUS_OPTIONS } from "./person-cells";
import { ResourceRowActions } from "./resource-row-actions";

const ROLE_OPTIONS = (["SUPER_ADMIN", "USER"] as const).map((role) => [role, humanizePlatformRole(role)] as const);

const COMPARATORS: Record<string, (a: User, b: User) => number> = {
  name: (a, b) => compareText(a.name, b.name),
  email: (a, b) => compareText(a.email, b.email),
  platformRole: (a, b) => compareText(humanizePlatformRole(a.platformRole), humanizePlatformRole(b.platformRole)),
  isActive: (a, b) => compareActive(a.isActive, b.isActive),
  emailVerifiedAt: (a, b) => compareDate(a.emailVerifiedAt, b.emailVerifiedAt),
  createdAt: (a, b) => compareDate(a.createdAt, b.createdAt),
};

export function AdminUsersListClient({ users }: Readonly<{ users: User[] }>) {
  const basePath = "/dashboard/admin/users";
  const list = useListFilters({
    basePath,
    defaultOrderBy: "name",
    filters: { urole: null, ustatus: ACTIVE_STATUSES },
    sortFields: Object.keys(COMPARATORS),
  });
  const { urole, ustatus } = list.values;
  const direction = list.order === "ASC" ? 1 : -1;

  const matches = users
    .filter(
      (user) =>
        matchesText(list.query, [user.name, user.email, humanizePlatformRole(user.platformRole)]) &&
        (urole === "all" || user.platformRole === urole) &&
        matchesStatus(ustatus, user.isActive),
    )
    .sort((a, b) => direction * COMPARATORS[list.orderBy](a, b));
  const { pageItems, meta } = paginateItems(matches, list.searchParams);

  return (
    <div className="space-y-4">
      <ListToolbar list={list} placeholder="Buscar por nombre, correo o rol…">
        <FilterSelect label="Rol" list={list} name="urole" options={ROLE_OPTIONS} />
        <FilterSelect label="Estado" list={list} name="ustatus" options={STATUS_OPTIONS} />
      </ListToolbar>

      <TableFrame>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <SortableHead field="name" label="Usuario" list={list} />
              <SortableHead field="email" label="Correo" list={list} />
              <SortableHead field="platformRole" label="Rol" list={list} />
              <SortableHead field="isActive" label="Estado" list={list} />
              <SortableHead field="emailVerifiedAt" label="Verificado" list={list} />
              <SortableHead field="createdAt" label="Creación" list={list} />
              <TableHead className="w-[120px] text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pageItems.length === 0 ? <EmptyRow colSpan={7} /> : null}
            {pageItems.map((user) => (
              <TableRow className="text-sm" key={user.id}>
                <TableCell>
                  <PersonCell avatar={resolveAvatarUrl(user)} name={user.name} />
                </TableCell>
                <TableCell className="text-muted-foreground">{user.email}</TableCell>
                <TableCell>
                  <Badge variant={user.platformRole === "SUPER_ADMIN" ? "default" : "secondary"}>
                    {humanizePlatformRole(user.platformRole)}
                  </Badge>
                </TableCell>
                <TableCell>{activeBadge(user.isActive)}</TableCell>
                <TableCell>
                  {user.emailVerifiedAt ? (
                    <ListDateTimeGT value={user.emailVerifiedAt} />
                  ) : (
                    <Badge variant="inactive">Sin verificar</Badge>
                  )}
                </TableCell>
                <TableCell>
                  <ListDateTimeGT value={user.createdAt} />
                </TableCell>
                <TableCell className="text-right">
                  <ResourceRowActions
                    deleteConfirmActionLabel="Desactivar"
                    deleteConfirmMessage="Esta acción lo inhabilita para iniciar sesión."
                    deleteConfirmTitle="¿Desactivar este usuario?"
                    deleteSuccessMessage="Usuario desactivado correctamente."
                    editHref={`${basePath}/${user.id}/edit`}
                    onDelete={() => deleteUser(user.id)}
                    viewHref={`${basePath}/${user.id}`}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableFrame>

      <ListFooter entityLabel="usuarios" list={list} meta={meta} />
    </div>
  );
}
