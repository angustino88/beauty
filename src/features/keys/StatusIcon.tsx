import {
  ExportOutlined,
  CalendarOutlined,
  ExclamationCircleFilled,
  MinusCircleOutlined,
  StopOutlined,
} from "@ant-design/icons";

const icons: Record<string, typeof CalendarOutlined> = {
  Reserved: CalendarOutlined,
  "Checked out": ExportOutlined,
  Overdue: ExclamationCircleFilled,
  Disabled: StopOutlined,
  Unassigned: MinusCircleOutlined,
};

export function StatusIcon({ label }: { label: string }) {
  const Icon = icons[label];
  // Healthy states (Available / Confirmed / Active) use a quiet dot instead of a
  // heavy filled check so the badge reads as a status, not a success alert.
  if (!Icon) return <i className="ks-dot" aria-hidden="true" />;
  return <Icon aria-hidden="true" />;
}
