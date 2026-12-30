import { useEffect, useState } from 'react';
import { Button, Form, Input, InputNumber, Modal, Select } from '@/components/ui/controls';
import {
  useLabsBenchesOptionsRetrieveQuery,
  useLabsEquipmentPlacementDestroyByEquipmentIdMutation,
  useLabsEquipmentPlacementUpdateByEquipmentIdMutation,
  useLabsRoomsRetrieveQuery,
  useLabsStationsRetrieveQuery,
  type EquipmentPlacementWrite,
} from '@/shared/api/generated/api';
import { locationPickerArgs } from '@/shared/api/locationPickers';
import { MoveEndsConnections } from '@/features/spaces/connections/MoveEndsConnections';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import type { EquipmentItem } from '../types/equipment';

type PlacementTarget = 'room' | 'station' | 'bench' | 'note';

type PlacementFormValues = EquipmentPlacementWrite & {
  target: PlacementTarget;
  target_id?: number;
};

interface EquipmentPlacementModalProps {
  item: EquipmentItem | null;
  onClose: () => void;
  onChanged: () => void;
}

export function EquipmentPlacementModal({
  item,
  onClose,
  onChanged,
}: EquipmentPlacementModalProps) {
  const [form] = Form.useForm<PlacementFormValues>();
  const placementTarget = Form.useWatch('target', form);
  const [searchState, setSearchState] = useState<{ itemId: number | null; text: string }>({
    itemId: null,
    text: '',
  });
  const search = searchState.itemId === (item?.id ?? null) ? searchState.text : '';
  const updateSearch = (text: string) => setSearchState({ itemId: item?.id ?? null, text });

  const [updatePlacement, { isLoading: updating }] =
    useLabsEquipmentPlacementUpdateByEquipmentIdMutation();
  const [clearPlacement, { isLoading: clearing }] =
    useLabsEquipmentPlacementDestroyByEquipmentIdMutation();

  useEffect(() => {
    if (!item) return;
    form.resetFields();
    const current = item.placement;
    const rawTarget = current?.target_type?.value;
    const target: PlacementTarget =
      rawTarget === 'room' || rawTarget === 'station' || rawTarget === 'bench' || rawTarget === 'note'
        ? rawTarget
        : 'note';
    const targetId =
      current?.bench?.id ?? current?.station?.id ?? current?.room?.id;
    form.setFieldsValue({
      target,
      target_id: targetId,
      location_note: current?.location_note ?? '',
      role: current?.role ?? '',
      position: current?.position ?? undefined,
    });
  }, [item, form]);

  const includeIds =
    item?.placement && item.placement.target_type.value === placementTarget
      ? [
          placementTarget === 'bench'
            ? item.placement.bench?.id
            : placementTarget === 'station'
              ? item.placement.station?.id
              : placementTarget === 'room'
                ? item.placement.room?.id
                : undefined,
        ].filter((id): id is number => typeof id === 'number')
      : undefined;

  const queryArgs = { q: search || undefined, includeIds };
  // Rooms and stations come from their lists, since their selectors need a typed search (OPT-11).
  const { data: roomOptions, isFetching: loadingRooms } = useLabsRoomsRetrieveQuery(
    locationPickerArgs(search),
    { skip: !item || placementTarget !== 'room' },
  );
  const { data: stationOptions, isFetching: loadingStations } = useLabsStationsRetrieveQuery(
    locationPickerArgs(search),
    { skip: !item || placementTarget !== 'station' },
  );
  const { data: benchOptions, isFetching: loadingBenches } = useLabsBenchesOptionsRetrieveQuery(
    queryArgs,
    { skip: !item || placementTarget !== 'bench' },
  );

  const listedOptions: Array<{ id: number; name: string; sku?: string | null }> | undefined =
    placementTarget === 'room'
      ? roomOptions?.data
      : placementTarget === 'station'
        ? stationOptions?.data
        : benchOptions?.data;
  // A list page may not hold the current room or station, so keep it selectable by its name.
  const currentPlacement =
    placementTarget === 'room'
      ? item?.placement?.room
      : placementTarget === 'station'
        ? item?.placement?.station
        : null;
  const placementOptions =
    currentPlacement && !search && !listedOptions?.some(({ id }) => id === currentPlacement.id)
      ? [{ id: currentPlacement.id, name: currentPlacement.name, sku: null }, ...(listedOptions ?? [])]
      : listedOptions;

  const handleClear = async () => {
    if (!item) return;
    try {
      await clearPlacement({ equipmentId: item.id }).unwrap();
      onChanged();
      onClose();
      notify.success('Placement cleared', { code: item.sku || undefined });
    } catch (error) {
      notify.error('Unable to clear placement', {
        description: getApiErrorMessage(error, 'Please try again.'),
      });
    }
  };

  const handleFinish = async (values: PlacementFormValues) => {
    if (!item) return;
    const { target, target_id, location_note, role, position } = values;
    const targetId = target === 'room' || target === 'station' || target === 'bench' ? target_id : undefined;
    const equipmentPlacementWrite: EquipmentPlacementWrite = {
      ...(targetId !== undefined ? { [`${target}_id`]: targetId } : {}),
      location_note: location_note?.trim(),
      role,
      position,
    };
    try {
      await updatePlacement({ equipmentId: item.id, equipmentPlacementWrite }).unwrap();
      onChanged();
      onClose();
      notify.success('Placement updated', { code: item.sku || undefined });
    } catch (error) {
      notify.error('Unable to update placement', {
        description: getApiErrorMessage(error, 'Please try again.'),
      });
    }
  };

  return (
    <Modal
      title={`Placement: ${item?.sku ?? ''}`}
      open={item !== null}
      onCancel={onClose}
      onOk={() => form.submit()}
      okText="Save placement"
      confirmLoading={updating}
      destroyOnHidden
      footer={(_, { OkBtn, CancelBtn }) => (
        <>
          <Button
            loading={clearing}
            disabled={!item?.placement}
            onClick={() => void handleClear()}
          >
            Clear placement
          </Button>
          <CancelBtn />
          <OkBtn />
        </>
      )}
    >
      {item && <MoveEndsConnections unitId={item.id} />}
      <Form form={form} layout="vertical" onFinish={(values) => void handleFinish(values)}>
        <Form.Item name="target" label="Location type" rules={[{ required: true }]}>
          <Select
            options={['room', 'station', 'bench', 'note'].map((target) => ({
              value: target,
              label: target[0].toUpperCase() + target.slice(1),
            }))}
            onChange={() => {
              form.setFieldValue('target_id', undefined);
              updateSearch('');
            }}
          />
        </Form.Item>
        {placementTarget !== 'note' && (
          <Form.Item
            name="target_id"
            label={`${placementTarget ?? 'Location'} ID`}
            rules={[{ required: true, type: 'number', min: 1 }]}
          >
            <Select
              showSearch
              filterOption={false}
              onSearch={updateSearch}
              loading={loadingRooms || loadingStations || loadingBenches}
              options={
                placementOptions?.map(({ id, name, sku }) => ({
                  value: id,
                  label: sku ? `${sku} — ${name}` : name,
                })) ?? []
              }
              placeholder={`Search ${placementTarget ?? 'location'} by name or SKU`}
            />
          </Form.Item>
        )}
        <Form.Item
          name="location_note"
          label="Location note"
          rules={placementTarget === 'note' ? [{ required: true }] : []}
        >
          <Input />
        </Form.Item>
        <Form.Item name="role" label="Role">
          <Input />
        </Form.Item>
        <Form.Item name="position" label="Position">
          <InputNumber min={0} precision={0} style={{ width: '100%' }} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
