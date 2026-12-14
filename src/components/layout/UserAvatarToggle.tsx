import { Avatar, Button, Popconfirm, Popover, Tooltip, Upload, type UploadProps } from 'antd';
import { CloudUploadOutlined, DeleteOutlined, LoadingOutlined, LogoutOutlined, SwapOutlined, UserOutlined } from '@ant-design/icons';
import { ChevronsUpDown } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import styleCss from './layout.module.css';
import { useUploadAvatarMutation, useRemoveAvatarMutation } from '@/features/auth/api';
import { useLogout } from '@/features/auth/hooks';
import { getAvatarUrl } from '@/shared/utils/avatar';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import { getAvailableBackends, getSelectedBackend, isRouterMode } from '@/shared/lib/backendTarget';
import { useCan, useDepartmentScope } from '@/features/auth/hooks/useCan';
import { DEPARTMENT_SCOPED_PERMISSIONS, departmentScopeLabel } from '@/features/auth/permissions';

interface UserAvatarToggleProps {
  username: string;
  displayName: string;
  avatar: string | null;
  roles?: string[];
  collapsed: boolean;
  onUploadSuccess?: (url: string) => void;
  onRemoveSuccess?: () => void;
}

const ROLE_LABELS: Record<string, string> = {
  admin: 'Admin',
  coord: 'Coordinator',
  member: 'Member',
};

function formatRoleLabel(roles?: string[]): string | null {
  if (!roles || roles.length === 0) return null;
  const raw = roles[0]?.trim().toLowerCase();
  if (!raw) return null;
  if (ROLE_LABELS[raw]) return ROLE_LABELS[raw];
  return raw
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

const UserAvatarToggle: React.FC<UserAvatarToggleProps> = ({
  username,
  displayName,
  avatar,
  roles,
  collapsed,
  onUploadSuccess,
  onRemoveSuccess,
}) => {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [uploadAvatar, { isLoading: uploading }] = useUploadAvatarMutation();
  const [removeAvatar, { isLoading: removing }] = useRemoveAvatarMutation();
  const { handleFullLogout, handleSwitchWorkspace } = useLogout();
  // Router mode: the workspace this session belongs to, and whether the user can choose another one.
  const currentWorkspace = useMemo(() => (isRouterMode() ? getSelectedBackend() : null), []);
  const canSwitchWorkspace = useMemo(() => isRouterMode() && getAvailableBackends().length > 1, []);

  const avatarSrc = getAvatarUrl(avatar, username);
  const hasRealAvatar = !!avatar;
  const accountName = displayName.trim() || username;
  const accountEmail = username.includes('@') ? username : `${username}@bosch.com`;
  const primaryRole = useMemo(() => formatRoleLabel(roles), [roles]);
  const can = useCan();
  const departmentScope = useDepartmentScope();
  const departmentsLabel = useMemo(
    () => departmentScopeLabel(departmentScope, [...DEPARTMENT_SCOPED_PERMISSIONS].some((permission) => can(permission))),
    [departmentScope, can],
  );

  const beforeUpload = (file: File): boolean | typeof Upload.LIST_IGNORE | Promise<boolean | typeof Upload.LIST_IGNORE> => {
    const isJpgOrPng = file.type === 'image/jpeg' || file.type === 'image/png';
    if (!isJpgOrPng) {
      notify.warning('Unsupported image format', {
        description: 'Please upload a JPG or PNG image.',
      });
      return Upload.LIST_IGNORE;
    }
    const isLt5M = file.size / 1024 / 1024 < 5;
    if (!isLt5M) {
      notify.warning('Image exceeds size limit', {
        description: 'Profile photos must be smaller than 5 MB.',
      });
      return Upload.LIST_IGNORE;
    }

    return new Promise<boolean | typeof Upload.LIST_IGNORE>((resolve) => {
      const img = new Image();
      const objectUrl = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        const aspectRatio = img.width / img.height;
        if (aspectRatio < 0.5 || aspectRatio > 2) {
          notify.warning('Image dimensions not supported', {
            description: 'Use an image with an aspect ratio between 1:2 and 2:1.',
          });
          resolve(Upload.LIST_IGNORE);
        } else {
          resolve(true);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        notify.error('Unable to read image file', {
          description: 'Select a valid JPG or PNG image and try again.',
        });
        resolve(Upload.LIST_IGNORE);
      };
      img.src = objectUrl;
    });
  };

  const handleCustomRequest: NonNullable<UploadProps['customRequest']> = async (options) => {
    const { onSuccess, onError, file } = options;
    if (!(file instanceof File)) {
      onError?.(new Error('Invalid upload payload'));
      return;
    }
    const formData = new FormData();
    formData.append('avatar', file);
    try {
      const result = await uploadAvatar(formData).unwrap();
      onUploadSuccess?.(result.avatar);
      onSuccess?.(result.avatar);
      setPopoverOpen(false);
      notify.success('Profile photo updated');
    } catch (err: unknown) {
      onError?.(err instanceof Error ? err : new Error('Upload failed'));
      notify.error('Unable to update profile photo', {
        description: getApiErrorMessage(err, 'Please try again.'),
      });
    }
  };

  const handleRemove = async () => {
    try {
      await removeAvatar().unwrap();
      onRemoveSuccess?.();
      setPopoverOpen(false);
      notify.success('Profile photo removed');
    } catch (err: unknown) {
      notify.error('Unable to remove profile photo', {
        description: getApiErrorMessage(err, 'Please try again.'),
      });
    }
  };

  const handleSwitch = async () => {
    setLoggingOut(true);
    setPopoverOpen(false);
    await handleSwitchWorkspace();
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    setPopoverOpen(false);
    await handleFullLogout();
  };

  const avatarNode = (
    <div className={styleCss.userAvatar}>
      <Avatar
        size={34}
        alt={`${accountName} avatar`}
        src={!uploading ? avatarSrc || undefined : undefined}
        icon={uploading ? <LoadingOutlined /> : !avatarSrc ? <UserOutlined /> : undefined}
      />
      <span className={styleCss.userAvatarOnlineDot} aria-hidden="true" />
    </div>
  );

  const uploadProps: UploadProps = {
    name: 'avatar',
    showUploadList: false,
    beforeUpload,
    customRequest: handleCustomRequest,
    accept: 'image/png,image/jpeg',
    disabled: uploading || removing,
  };

  const accountMenu = (
    <div className={styleCss.accountMenu}>
      <div className={styleCss.accountMenuHeader}>
        <div className={styleCss.accountMenuAvatar}>
          <Avatar
            size={46}
            alt={`${accountName} avatar`}
            src={!uploading ? avatarSrc || undefined : undefined}
            icon={uploading ? <LoadingOutlined /> : !avatarSrc ? <UserOutlined /> : undefined}
          />
          <span className={styleCss.accountStatusDot} aria-hidden="true" />
        </div>
        <div className={styleCss.accountMenuIdentity}>
          <strong title={accountName}>{accountName}</strong>
          <span title={accountEmail}>{accountEmail}</span>
          <div className={styleCss.accountMenuBadges}>
            <span className={styleCss.accountMenuStatus}>
              <i aria-hidden="true" />
              Signed in
            </span>
            {primaryRole && (
              <span className={styleCss.accountMenuRole}>{primaryRole}</span>
            )}
          </div>
        </div>
      </div>
      <div className={styleCss.accountMenuBody}>
        <span className={styleCss.accountMenuSectionLabel}>Profile photo</span>
        <Upload {...uploadProps} className={styleCss.accountMenuUpload}>
          <Button
            className={styleCss.accountMenuAction}
            type="text"
            block
            icon={<CloudUploadOutlined />}
            loading={uploading}
          >
            Change avatar
          </Button>
        </Upload>
        {hasRealAvatar && (
          <Popconfirm
            title="Remove avatar?"
            description="Your generated avatar will be used instead."
            okText="Remove"
            okButtonProps={{ danger: true }}
            onConfirm={handleRemove}
          >
            <Button
              className={styleCss.accountMenuAction}
              type="text"
              block
              danger
              icon={<DeleteOutlined />}
              loading={removing}
            >
              Remove avatar
            </Button>
          </Popconfirm>
        )}
        <div className={styleCss.accountMenuDivider} />
        <span className={styleCss.accountMenuSectionLabel}>Session</span>
        {currentWorkspace && (
          <span className={styleCss.accountMenuWorkspace} title={currentWorkspace.name || currentWorkspace.backendId}>
            Workspace: {currentWorkspace.name || currentWorkspace.backendId}
          </span>
        )}
        {departmentsLabel && (
          <span className={styleCss.accountMenuWorkspace} title={`You can change records of: ${departmentsLabel}`}>
            Departments: {departmentsLabel}
          </span>
        )}
        {canSwitchWorkspace && (
          <Button
            className={styleCss.accountMenuAction}
            type="text"
            block
            icon={<SwapOutlined />}
            disabled={loggingOut}
            onClick={() => void handleSwitch()}
          >
            Switch workspace
          </Button>
        )}
        <Button
          className={styleCss.accountMenuAction}
          type="text"
          block
          icon={<LogoutOutlined />}
          loading={loggingOut}
          onClick={() => void handleLogout()}
        >
          Sign out
        </Button>
      </div>
    </div>
  );

  const triggerButton = (
    <button
      className={`${styleCss.accountTrigger} ${collapsed ? styleCss.accountTriggerCollapsed : ''}`}
      type="button"
      aria-label={`Open account menu for ${accountName}`}
      aria-haspopup="dialog"
      aria-expanded={popoverOpen}
    >
      {avatarNode}
      {!collapsed && (
        <>
          <div className={styleCss.userIdentity}>
            <span className={styleCss.displayName} title={accountName}>{accountName}</span>
            <span className={styleCss.username} title={accountEmail}>{accountEmail}</span>
          </div>
          <ChevronsUpDown size={14} className={styleCss.accountMenuIcon} aria-hidden="true" />
        </>
      )}
    </button>
  );

  return (
    <div className={`${styleCss.usernameContainer} ${collapsed ? styleCss.usernameContainerCollapsed : ''}`}>
      <Popover
        content={accountMenu}
        trigger="click"
        placement={collapsed ? 'rightBottom' : 'topLeft'}
        open={popoverOpen}
        onOpenChange={setPopoverOpen}
        arrow={false}
        destroyOnHidden
        styles={{ container: { padding: 0, background: 'transparent', boxShadow: 'none' } }}
      >
        {collapsed ? (
          <Tooltip title={popoverOpen ? undefined : accountName} placement="right">
            {triggerButton}
          </Tooltip>
        ) : (
          triggerButton
        )}
      </Popover>
    </div>
  );
};

export default React.memo(UserAvatarToggle);

