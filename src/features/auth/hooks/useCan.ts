import { useCallback } from 'react';
import { useAppSelector } from '@/app/store';
import { holds, holdsIn, type DepartmentScope, type LabsPermission } from '../permissions';

/**
 * `can(permission)` for the signed-in user, from `GET /api/users/me` → `effective_permissions`.
 * Use it to show or hide actions; the server still decides (handle 403).
 */
export function useCan(): (permission: LabsPermission) => boolean {
  const permissions = useAppSelector((state) => state.me.permissions);
  return useCallback((permission: LabsPermission) => holds(permissions, permission), [permissions]);
}

/** Whether the signed-in user holds one permission. */
export function usePermission(permission: LabsPermission): boolean {
  return useAppSelector((state) => holds(state.me.permissions, permission));
}

/**
 * `canIn(permission, departmentId)`: whether the user may use `permission` on a record of that department
 * (`null` for a record with no department). Use it for per-record actions such as edit and delete; the
 * server still decides (handle 403 `department_scope`).
 */
export function useCanIn(): (permission: LabsPermission, departmentId: number | null | undefined) => boolean {
  const permissions = useAppSelector((state) => state.me.permissions);
  const scope = useAppSelector((state) => state.me.departmentScope);
  return useCallback(
    (permission: LabsPermission, departmentId: number | null | undefined) =>
      holdsIn(permissions, scope, permission, departmentId),
    [permissions, scope],
  );
}

/** The signed-in user's department scope, for display. */
export function useDepartmentScope(): DepartmentScope {
  return useAppSelector((state) => state.me.departmentScope);
}
