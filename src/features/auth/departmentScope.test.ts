import test from 'node:test';
import assert from 'node:assert/strict';
import { meFromUser } from './meSlice.ts';
import {
  departmentScopeFrom,
  departmentScopeLabel,
  holdsIn,
  permissionSetFrom,
  WORKSPACE_WIDE_SCOPE,
} from './permissions.ts';

const coordinator = permissionSetFrom({ labs: ['lab_operations.manage', 'assessment.read_any'] });
const chemistry = { has_all_departments: false, is_enforced: true, departments: [{ id: 1, name: 'Chemistry' }] };

test('a coordinator changes records of their own departments only', () => {
  const scope = departmentScopeFrom(chemistry);

  assert.equal(holdsIn(coordinator, scope, 'lab_operations.manage', 1), true);
  assert.equal(holdsIn(coordinator, scope, 'lab_operations.manage', 2), false);
});

test('a record with no department is for administrators only', () => {
  assert.equal(holdsIn(coordinator, departmentScopeFrom(chemistry), 'lab_operations.manage', null), false);
  const admin = departmentScopeFrom({ has_all_departments: true, is_enforced: true, departments: [] });
  assert.equal(holdsIn(coordinator, admin, 'lab_operations.manage', null), true);
  assert.equal(holdsIn(coordinator, admin, 'lab_operations.manage', 9), true);
});

test('permissions outside department scope ignore the department', () => {
  assert.equal(holdsIn(coordinator, departmentScopeFrom(chemistry), 'assessment.read_any', 2), true);
});

test('without the permission no department helps', () => {
  assert.equal(holdsIn(coordinator, departmentScopeFrom(chemistry), 'finance.manage', 1), false);
});

test('nothing is hidden while the backend does not enforce scope', () => {
  const notEnforced = departmentScopeFrom({ ...chemistry, is_enforced: false });
  assert.equal(holdsIn(coordinator, notEnforced, 'lab_operations.manage', 2), true);
  assert.equal(holdsIn(coordinator, notEnforced, 'lab_operations.manage', null), true);
});

test('an older backend without effective_departments stays workspace-wide', () => {
  assert.deepEqual(departmentScopeFrom(undefined), WORKSPACE_WIDE_SCOPE);
  assert.deepEqual(departmentScopeFrom(null), WORKSPACE_WIDE_SCOPE);
  const me = meFromUser({ id: 1, username: 'carol', avatar_url: null, effective_permissions: { labs: ['lab_operations.manage'] } });
  assert.equal(holdsIn(me.permissions, me.departmentScope, 'lab_operations.manage', 5), true);
});

test('a malformed scope grants no department', () => {
  const scope = departmentScopeFrom({ has_all_departments: 'yes', departments: [{ id: '1' }, null, { id: 3.5 }] });
  assert.equal(scope.hasAllDepartments, false);
  assert.equal(scope.isEnforced, true);
  assert.deepEqual(scope.departments, []);
  assert.equal(holdsIn(coordinator, scope, 'lab_operations.manage', 1), false);
});

test('meFromUser reads effective_departments', () => {
  const me = meFromUser({
    id: 7,
    username: 'carol',
    avatar_url: null,
    effective_permissions: { labs: ['lab_operations.manage'] },
    effective_departments: chemistry,
  });
  assert.deepEqual(me.departmentScope, { hasAllDepartments: false, isEnforced: true, departments: [{ id: 1, name: 'Chemistry' }] });
});

test('the account menu names the departments only when scope matters', () => {
  assert.equal(departmentScopeLabel(departmentScopeFrom(chemistry), true), 'Chemistry');
  assert.equal(departmentScopeLabel(departmentScopeFrom(chemistry), false), null);
  assert.equal(departmentScopeLabel(departmentScopeFrom({ ...chemistry, is_enforced: false }), true), null);
  assert.equal(departmentScopeLabel(departmentScopeFrom({ has_all_departments: true, is_enforced: true }), true), 'All departments');
  assert.match(departmentScopeLabel(departmentScopeFrom({ ...chemistry, departments: [] }), true) ?? '', /No department assigned/);
});
