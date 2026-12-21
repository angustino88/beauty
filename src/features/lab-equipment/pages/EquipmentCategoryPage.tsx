import React from 'react';
import { useParams } from 'react-router-dom';
import { Result } from '@/components/ui/controls';
import { ErrorBoundary } from '@/components/errors/ErrorBoundary';
import { BuddyResultArt } from '@/features/pixel-buddy';
import { EQUIPMENT_CATEGORIES } from '../categories/registry';
import type { EquipmentCategoryKey } from '../types/equipment';
import UnifiedEquipmentPage from '../components/UnifiedEquipmentPage';

export interface EquipmentCategoryPageProps {
  categoryKey?: EquipmentCategoryKey;
}

export const EquipmentCategoryPage: React.FC<EquipmentCategoryPageProps> = ({ categoryKey: propCategoryKey }) => {
  const { category: paramCategory } = useParams<{ category: string }>();
  const activeKey = (propCategoryKey ?? paramCategory) as EquipmentCategoryKey | undefined;

  const config = activeKey ? EQUIPMENT_CATEGORIES[activeKey] : undefined;

  if (!config) {
    return (
      <Result
        icon={<BuddyResultArt scene="notFound" />}
        title="Category not found"
        subTitle={`The equipment category "${activeKey || ''}" does not exist.`}
      />
    );
  }

  return (
    <ErrorBoundary
      variant="inline"
      source="EquipmentCategoryPage"
      resetKey={activeKey}
      title="Equipment page could not be displayed"
      description="Try reloading this inventory view. If the issue persists, contact lab support."
    >
      <UnifiedEquipmentPage config={config} />
    </ErrorBoundary>
  );
};

export default EquipmentCategoryPage;
