import { Suspense, lazy, type ReactNode } from 'react';
import { Spin } from 'antd';
import { useAppSelector } from '@/app/store';
import { useGetMeQuery } from '@/features/auth/api';
import { holds, type LabsPermission } from '@/features/auth/permissions';
import { PageLoadingFallback } from '@/components/layout/PageLoadingFallback';
import { resolvePermissionRouteState } from './permissionRouteState';

const AccessDenied = lazy(() => import('@/pages/errors/AccessDenied'));

interface PermissionRouteProps {
  children: ReactNode;
  /** The Labs permission the page needs (`GET /api/users/me` → `effective_permissions`). */
  permission: LabsPermission;
}

export default function PermissionRoute({ children, permission }: PermissionRouteProps) {
  const isLoggedIn = useAppSelector((state) => state.auth.isLoggedIn);
  const bootstrapStatus = useAppSelector((state) => state.auth.bootstrapStatus);
  const meLoaded = useAppSelector((state) => state.me.id !== null);
  const { data, isLoading, isFetching, isUninitialized } = useGetMeQuery(undefined, {
    skip: !isLoggedIn || bootstrapStatus !== 'authenticated',
  });
  const hasAccess = useAppSelector((state) => holds(state.me.permissions, permission));
  const decision = resolvePermissionRouteState({
    isLoggedIn,
    bootstrapStatus,
    meLoaded,
    hasAccess,
    query: { isUninitialized, isLoading, isFetching, hasData: Boolean(data) },
  });

  if (decision === 'loading') {
    return (
      <div style={{ minHeight: '40vh', display: 'grid', placeItems: 'center' }}>
        <Spin size="large" />
      </div>
    );
  }

  if (decision === 'denied') {
    return (
      <Suspense fallback={<PageLoadingFallback />}>
        <AccessDenied />
      </Suspense>
    );
  }

  return <>{children}</>;
}
