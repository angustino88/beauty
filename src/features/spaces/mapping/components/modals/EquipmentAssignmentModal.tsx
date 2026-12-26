import { skipToken } from "@reduxjs/toolkit/query";
import { Link } from "react-router-dom";
import {
  Button,
  Card,
  Divider,
  Empty,
  Form,
  Input,
  InputNumber,
  List,
  Modal,
  Popconfirm,
  Select,
  Space,
  Tag,
  Typography,
} from "@/components/ui/controls";
import { getApiErrorMessage, notify } from "@/shared/notifications";
import { DeleteOutlined, PlusOutlined } from "@/shared/icons";
import { MoveEndsConnections } from "@/features/spaces/connections/MoveEndsConnections";
import { useBenchConnectionsQuery } from "@/features/spaces/connections/api";
import { connectedUnitsText, unitCode } from "@/features/spaces/connections/connectionText";
import { ResourceBadge } from "@/components/display/ResourceBadge";
import { usePagedOptions } from "@/shared/hooks/usePagedOptions";
import {
  useAssignEquipmentMutation,
  useUnassignEquipmentMutation,
} from "../../api";
import { categoryPath } from "../../columns/mappingColumnRenderers";
import { useCategoryKeyById } from "../../hooks/useCategoryKeyById";
import { resolveCategoryKey } from "../../utils/categoryKey";
import type { MappingEquipmentItem, ResourceMappingRow } from "../../types";

interface EquipmentAssignmentModalProps {
  open: boolean;
  row: ResourceMappingRow | null;
  onClose: () => void;
  onSuccess: () => void;
}

export function EquipmentAssignmentModal({
  open,
  row,
  onClose,
  onSuccess,
}: EquipmentAssignmentModalProps) {
  const [form] = Form.useForm<{ equipmentId: number; role?: string; position?: number }>();
  const keyById = useCategoryKeyById();
  // Equipment that can go on a bench right now (available = in service, operational, calibrated)
  // and is not on another bench. The first page loads when the list opens; more load on scroll.
  const equipment = usePagedOptions({
    path: "/api/labs/equipment",
    params: { status: "available", assigned: false },
    noun: "available equipment",
    enabled: open,
    toOption: (item: { id: number; name?: string | null; sku?: string | null }) => ({
      // SKU only in the control; the name shows on hover. Search is server-side, so name still matches.
      label: String(item.sku || item.name || item.id),
      title: item.name ?? undefined,
      value: item.id,
    }),
  });

  const [assignEquipment, { isLoading: assigning }] = useAssignEquipmentMutation();
  const [unassignEquipment, { isLoading: unassigning }] = useUnassignEquipmentMutation();

  const chosenEquipmentId = Form.useWatch("equipmentId", form);

  // Leaving the bench ends a unit's connections; the confirmation names them.
  const { currentData: connected } = useBenchConnectionsQuery(open && row ? { benchId: row.id } : skipToken);
  const endsWith = (equipmentId: number) => {
    const units = new Map((connected?.data.equipment ?? []).map((unit) => [unit.id, unit]));
    return connectedUnitsText(equipmentId, connected?.data.connections ?? [], (id) => unitCode(units.get(id)));
  };

  const handleAssign = async () => {
    if (!row) return;
    try {
      const values = await form.validateFields();
      await assignEquipment({
        equipmentId: values.equipmentId,
        body: {
          bench_id: row.id,
          role: values.role?.trim() || "default",
          position: values.position ?? 0,
        },
      }).unwrap();

      notify.success("Equipment assigned to bench");
      form.resetFields();
      onSuccess();
    } catch (err: unknown) {
      notify.error("Unable to assign equipment", {
        description: getApiErrorMessage(err, "Please review the selection and try again."),
      });
    }
  };

  const handleUnassign = async (equipment: MappingEquipmentItem) => {
    if (!row) return;
    try {
      await unassignEquipment({
        equipmentId: equipment.id,
        benchId: row.id,
      }).unwrap();

      notify.success("Equipment unassigned from bench", {
        code: equipment.sku || undefined,
        description: equipment.name || undefined,
      });
      onSuccess();
    } catch (err: unknown) {
      notify.error("Unable to unassign equipment", {
        description: getApiErrorMessage(err, "Please try again."),
      });
    }
  };

  return (
    <Modal
      open={open}
      title={`Manage equipment: ${row?.bench.name || row?.bench.sku || ""}`}
      onCancel={onClose}
      footer={[
        <Button key="close" type="primary" onClick={onClose}>
          Done
        </Button>,
      ]}
      width={680}
      destroyOnHidden
    >
      <div style={{ marginTop: 12 }}>
        <h4 style={{ marginBottom: 8, fontSize: 'var(--lm-text-sm)' }}>Assigned equipment ({row?.equipment.length ?? 0})</h4>
        {(!row?.equipment || row.equipment.length === 0) ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="No equipment currently assigned to this bench"
          />
        ) : (
          <List
            size="small"
            bordered
            dataSource={row.equipment}
            renderItem={(item) => {
              const categoryKey = resolveCategoryKey(item.category, keyById);
              const basePath = categoryPath(categoryKey);
              const targetPath = basePath
                ? `${basePath}?q=${encodeURIComponent(item.sku || item.name || "")}`
                : null;
              return (
                <List.Item
                  actions={[
                    <Popconfirm
                      key="unassign"
                      title={`Unassign ${item.name || item.sku}?`}
                      description={endsWith(item.id)
                        ? `This also ends its connections to ${endsWith(item.id)}. They stay in the history.`
                        : "This will detach the equipment from this bench."}
                      onConfirm={() => handleUnassign(item)}
                      okText="Unassign"
                      cancelText="Cancel"
                    >
                      <Button
                        danger
                        type="text"
                        icon={<DeleteOutlined />}
                        size="small"
                        loading={unassigning}
                      >
                        Unassign
                      </Button>
                    </Popconfirm>,
                  ]}
                >
                  <List.Item.Meta
                    title={
                      <Space wrap size={6}>
                        {item.sku && <Typography.Text code style={{ fontSize: 'var(--lm-text-xs)' }}>{item.sku}</Typography.Text>}
                        {targetPath ? (
                          <Link to={targetPath} onClick={onClose} style={{ fontWeight: 600 }}>
                            {item.name || item.sku}
                          </Link>
                        ) : (
                          <strong>{item.name || item.sku}</strong>
                        )}
                        <ResourceBadge kind={categoryKey === "sample" ? "sample" : "category"}>
                          {item.category?.name || "Equipment"}
                        </ResourceBadge>
                        {item.role && item.role !== "default" && <Tag color="default">{item.role}</Tag>}
                        {item.position != null && item.position !== 0 && <Tag color="default">Pos: {item.position}</Tag>}
                      </Space>
                    }
                  />
                </List.Item>
              );
            }}
          />
        )}

        <Divider style={{ margin: "16px 0" }} />

        <Card size="small" title="Assign new equipment">
          <Form form={form} layout="vertical">
            <Form.Item
              name="equipmentId"
              label="Select equipment"
              rules={[{ required: true, message: "Please select equipment to assign" }]}
            >
              <Select
                {...equipment.selectProps}
                placeholder="Choose equipment, or type a name or SKU"
                options={equipment.options}
                allowClear
              />
            </Form.Item>

            {chosenEquipmentId && <MoveEndsConnections unitId={chosenEquipmentId} />}

            <Space align="start" style={{ width: "100%" }}>
              <Form.Item name="role" label="Role (e.g. host, display, accessory)" initialValue="default">
                <Input placeholder="Role" style={{ width: 220 }} />
              </Form.Item>

              <Form.Item name="position" label="Position (optional)" initialValue={0}>
                <InputNumber min={0} placeholder="Position" style={{ width: 140 }} />
              </Form.Item>

              <Form.Item label=" " style={{ alignSelf: "flex-end" }}>
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={handleAssign}
                  loading={assigning}
                >
                  Assign
                </Button>
              </Form.Item>
            </Space>
          </Form>
        </Card>
      </div>
    </Modal>
  );
}
