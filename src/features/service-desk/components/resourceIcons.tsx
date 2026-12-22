import type { ReactNode } from 'react';
import {
  DesktopOutlined,
  EnvironmentOutlined,
  ExperimentOutlined,
  SafetyCertificateOutlined,
  ToolOutlined,
} from '@/shared/icons';
import type { ResourceTypeEnum } from '@/shared/api/generated/api';

export const RESOURCE_ICONS: Record<ResourceTypeEnum, ReactNode> = {
  equipment: <ToolOutlined />,
  bench: <ExperimentOutlined />,
  station: <DesktopOutlined />,
  room: <EnvironmentOutlined />,
  license: <SafetyCertificateOutlined />,
};
