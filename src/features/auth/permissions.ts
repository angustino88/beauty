/**
 * Labs permissions: what the signed-in user may do (backend role-based access design).
 *
 * The backend decides who holds each permission (`core/users/permissions.py` in Lab Mango; generated matrix
 * `docs/architecture/access-matrix.md`) and sends the user's permissions in
 * `GET /api/users/me` → `effective_permissions.labs` (`{ value, label }` items). The UI shows or hides actions
 * with these codes and never checks a role: changing who may do something is a backend change only.
 * The server stays authoritative: every action still handles 403.
 *
 * Keep this list in step with the backend registry. A code the backend sends that is not listed here is kept
 * (and still checked by `can`), so a newer backend never breaks the UI.
 */
export const LABS_PERMISSIONS = [
  // Lab Member
  'dashboard.read',
  'leaderboard.read',
  'bench_booking.manage_own',
  'organization.read',
  // Lab Coordinator (lab operator)
  'lab_operations.manage',
  'finance.manage',
  'bench_booking.manage_any',
  'bench_booking.approve',
  'bench_booking.book_during_downtime',
  'assessment.read_any',
  'reference_data.import',
  'agent.manage',
  'service_desk.handle',
  // Lab Administrator
  'equipment_reference.manage',
  'license_check.manage',
  'workbook.import',
  'telemetry_profile.approve',
  'service_desk.administer',
  'directory.read',
] as const;

export type LabsPermission = (typeof LABS_PERMISSIONS)[number];

/** The permission codes a user holds, as a lookup. */
export type PermissionSet = Readonly<Record<string, true>>;

interface EffectivePermissionsPayload {
  labs?: ReadonlyArray<{ value?: unknown } | string> | null;
}

/** Builds the lookup from `effective_permissions` of `GET /api/users/me`. Anything malformed grants nothing. */
export function permissionSetFrom(effective?: EffectivePermissionsPayload | null): PermissionSet {
  const held: Record<string, true> = {};
  if (!effective || !Array.isArray(effective.labs)) return held;
  for (const item of effective.labs) {
    const code = typeof item === 'string' ? item : item?.value;
    if (typeof code === 'string' && code.trim()) held[code.trim()] = true;
  }
  return held;
}

/** Whether `permissions` holds `permission`. Deny by default. */
export function holds(permissions: PermissionSet | null | undefined, permission: LabsPermission): boolean {
  return Boolean(permissions?.[permission]);
}

/**
 * Permissions the backend limits to the user's departments (`DEPARTMENT_SCOPED` in `core/users/permissions.py`).
 * A Lab Coordinator holds them only for the departments an administrator assigned; administrators hold them
 * for every department.
 */
export const DEPARTMENT_SCOPED_PERMISSIONS: ReadonlySet<LabsPermission> = new Set<LabsPermission>([
  'lab_operations.manage',
  'finance.manage',
  'bench_booking.manage_any',
  'bench_booking.approve',
  'agent.manage',
]);

export interface DepartmentRef {
  id: number;
  name: string;
}

/** Where the user may use a department-scoped permission (`GET /api/users/me` → `effective_departments`). */
export interface DepartmentScope {
  /** Administrators and superusers: every department. */
  hasAllDepartments: boolean;
  /** Whether the backend refuses out-of-scope changes yet. While false it only logs them, so the UI hides nothing. */
  isEnforced: boolean;
  departments: DepartmentRef[];
}

interface EffectiveDepartmentsPayload {
  has_all_departments?: unknown;
  is_enforced?: unknown;
  departments?: unknown;
}

/** A backend without department scope: every permission applies to the whole workspace. */
export const WORKSPACE_WIDE_SCOPE: DepartmentScope = { hasAllDepartments: true, isEnforced: false, departments: [] };

/**
 * Builds the scope from `effective_departments`. A missing field means an older backend with no department
 * scope (workspace-wide). A malformed one grants no department (deny by default).
 */
export function departmentScopeFrom(payload?: EffectiveDepartmentsPayload | null): DepartmentScope {
  if (payload === undefined || payload === null) return WORKSPACE_WIDE_SCOPE;
  const departments: DepartmentRef[] = [];
  if (Array.isArray(payload.departments)) {
    for (const item of payload.departments as unknown[]) {
      if (!item || typeof item !== 'object') continue;
      const { id, name } = item as { id?: unknown; name?: unknown };
      if (typeof id === 'number' && Number.isInteger(id)) {
        departments.push({ id, name: typeof name === 'string' && name.trim() ? name.trim() : `Department ${id}` });
      }
    }
  }
  return {
    hasAllDepartments: payload.has_all_departments === true,
    isEnforced: payload.is_enforced !== false,
    departments,
  };
}

/**
 * Whether the user may use `permission` on a record of `departmentId` (`null` when the record has no department).
 * Mirrors the backend check so the UI can hide actions it would refuse; the server still decides.
 */
export function holdsIn(
  permissions: PermissionSet | null | undefined,
  scope: DepartmentScope | null | undefined,
  permission: LabsPermission,
  departmentId: number | null | undefined,
): boolean {
  if (!holds(permissions, permission)) return false;
  if (!DEPARTMENT_SCOPED_PERMISSIONS.has(permission)) return true;
  const effective = scope ?? WORKSPACE_WIDE_SCOPE;
  if (effective.hasAllDepartments || !effective.isEnforced) return true;
  // A record with no department is for administrators only.
  if (departmentId === null || departmentId === undefined) return false;
  return effective.departments.some((department) => department.id === departmentId);
}

/**
 * What the account menu says about department scope, or null when it changes nothing for this user
 * (no department-scoped permission, or the backend does not enforce scope yet).
 */
export function departmentScopeLabel(scope: DepartmentScope, holdsScopedPermission: boolean): string | null {
  if (!holdsScopedPermission || !scope.isEnforced) return null;
  if (scope.hasAllDepartments) return 'All departments';
  if (scope.departments.length === 0) return 'No department assigned. Ask a lab administrator.';
  return scope.departments.map((department) => department.name).join(', ');
}
