import {
  ExportOutlined,
  CalendarOutlined,
  CheckCircleFilled,
  ExclamationCircleFilled,
  MinusCircleOutlined,
  StopOutlined,
} from "@ant-design/icons";

const icons: Record<string, typeof CheckCircleFilled> = {
  Reserved: CalendarOutlined,
  "Checked out": ExportOutlined,
  Overdue: ExclamationCircleFilled,
  Disabled: StopOutlined,
  Unassigned: MinusCircleOutlined,
};

export function StatusIcon({ label }: { label: string }) {
  const Icon = icons[label] ?? CheckCircleFilled;
  return <Icon aria-hidden="true" />;
}
