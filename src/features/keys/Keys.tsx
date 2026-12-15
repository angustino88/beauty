import { useState } from "react";
import {
  Alert,
  Button,
  Card,
  DatePicker,
  Drawer,
  Empty,
  Flex,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Spin,
  Table,
  Tabs,
  Tag,
  Typography,
} from "antd";
import { KeyOutlined, ReloadOutlined, PlusOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { baseApi } from "@/shared/lib/api";

type Booking = {
  id: number;
  starts_at: string;
  ends_at: string;
  owner: string;
  is_mine: boolean;
  is_collected: boolean;
};
type Slot = {
  id: number;
  number: number;
  key: null | {
    code: string;
    name: string;
    is_enabled: boolean;
    category: string;
    bookings: Booking[];
    loan: null | { id: number; holder: string; due_at: string };
  };
};
type Locker = { id: number; name: string; location: string; slots: Slot[] };
type Overview = {
  lockers: Locker[];
  is_manager: boolean;
  history: {
    id: number;
    created_at: string;
    place: string;
    actor: string;
    holder: string;
    action: string;
  }[];
};
const url = "/api/labs/keys";
const api = baseApi.injectEndpoints({
  endpoints: (b) => ({
    keyOverview: b.query<Overview, void>({ query: () => url }),
    recordKeyAction: b.mutation<void, Record<string, unknown>>({
      query: (body) => ({ url, method: "POST", body }),
    }),
  }),
});
const fmt = (v: string) => dayjs(v).format("DD MMM YYYY, HH:mm");
const current = (b: Booking) =>
  dayjs(b.starts_at).valueOf() <= Date.now() &&
  dayjs(b.ends_at).valueOf() > Date.now();
function status({ key: k }: Slot) {
  if (!k) return ["Unassigned", "default"];
  if (!k.is_enabled) return ["Disabled", "default"];
  if (k.loan)
    return dayjs(k.loan.due_at).isAfter(dayjs())
      ? ["Checked out", "blue"]
      : ["Overdue", "red"];
  if (k.bookings.some(current)) return ["Reserved", "orange"];
  return ["Available", "green"];
}
const required = [{ required: true }];
export default function Keys() {
  const { data, error, refetch, isFetching } = api.useKeyOverviewQuery(
    undefined,
    { pollingInterval: 20000, refetchOnMountOrArgChange: true },
  );
  const [send, { isLoading }] = api.useRecordKeyActionMutation();
  const [lockerId, choose] = useState<number>();
  const [slotId, select] = useState<number>();
  const [creating, create] = useState(false);
  const [issue, warn] = useState("");
  const [search, filter] = useState("");
  if (error)
    return (
      <Alert
        type="error"
        message="Unable to load key lockers. Check your lab access or retry."
        action={<Button onClick={refetch}>Retry</Button>}
      />
    );
  if (!data) return <Spin />;
  const { is_manager: manager, lockers } = data;
  const locker = lockers.find((l) => l.id === lockerId) ?? lockers[0];
  const slots = locker?.slots ?? [];
  const slot = slots.find((s) => s.id === slotId);
  const key = slot?.key;
  const active = key?.bookings.find(current);
  const schedule = lockers
    .flatMap((l) =>
      l.slots.flatMap(
        (s) =>
          s.key?.bookings.map((b) => ({
            ...b,
            place: l.name + " · " + s.number + " / " + s.key?.name,
            locker: l.id,
            slot: s.id,
          })) ?? [],
      ),
    )
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  async function act(action: string, values: Record<string, unknown> = {}) {
    warn("");
    try {
      await send({
        action,
        request_id: crypto.randomUUID(),
        ...(action === "locker" ? {} : { slot: slotId }),
        ...values,
      }).unwrap();
      await refetch();
      create(false);
      select(undefined);
    } catch (e) {
      const failure = (
        e as {
          data?: {
            error?: { message?: string; details?: { message?: string }[] };
          };
        }
      ).data?.error;
      const detail = failure?.details?.[0]?.message ?? failure?.message;
      warn(
        typeof detail === "string"
          ? detail
          : "Could not save. Check the times, identifier and current availability.",
      );
      refetch();
    }
  }
  const message = issue && <Alert type="error" message={issue} />;
  const open = (id: number) => {
    warn("");
    select(id);
  };
  const grid = (
    <>
      <Flex wrap gap={12} align="center">
        <Select
          style={{ minWidth: 220 }}
          value={locker?.id}
          options={lockers.map((l) => ({
            value: l.id,
            label: l.name + " · " + l.location,
          }))}
          onChange={choose}
        />
        <Input.Search
          allowClear
          placeholder="Find key, code or slot"
          style={{ maxWidth: 260 }}
          value={search}
          onChange={(e) => filter(e.target.value)}
        />
      </Flex>
      <Flex wrap gap={6} style={{ margin: "18px 0" }}>
        {[
          "Available",
          "Reserved",
          "Checked out",
          "Overdue",
          "Disabled",
          "Unassigned",
        ].map((name) => (
          <Tag key={name}>
            {name} · {slots.filter((s) => status(s)[0] === name).length}
          </Tag>
        ))}
      </Flex>
      {!slots.length && (
        <Empty
          description={
            manager
              ? "Add your first locker to start assigning keys."
              : "No lockers configured."
          }
        />
      )}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,190px),1fr))",
          gap: 12,
        }}
      >
        {slots
          .filter((s) =>
            [s.number, s.key?.code, s.key?.name, s.key?.category]
              .join(" ")
              .toLowerCase()
              .includes(search.toLowerCase()),
          )
          .map((s) => {
            const [label, color] = status(s);
            return (
              <Card
                size="small"
                key={s.id}
                hoverable={!!s.key || manager}
                onClick={() => {
                  if (s.key || manager) open(s.id);
                }}
              >
                <Flex justify="space-between" align="center">
                  <Typography.Text type="secondary">
                    SLOT {String(s.number).padStart(2, "0")}
                  </Typography.Text>
                  <Tag color={color}>{label}</Tag>
                </Flex>
                <Button
                  type="link"
                  disabled={!s.key && !manager}
                  style={{
                    padding: 0,
                    maxWidth: "100%",
                    overflow: "hidden",
                    marginTop: 12,
                  }}
                  icon={<KeyOutlined />}
                >
                  {s.key?.name ?? (manager ? "Assign key" : "Empty")}
                </Button>
                <div>
                  <Typography.Text type="secondary">
                    {s.key?.loan
                      ? "Due " + fmt(s.key.loan.due_at)
                      : s.key
                        ? s.key.category + " · " + s.key.code
                        : "—"}
                  </Typography.Text>
                </div>
              </Card>
            );
          })}
      </div>
    </>
  );
  return (
    <div style={{ padding: 20 }}>
      <Flex wrap align="center" justify="space-between" gap={12}>
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>
            Key Management & Booking
          </Typography.Title>
          <Typography.Text type="secondary">
            Manual records · Updated every 20 seconds · Times shown in your
            local time zone
          </Typography.Text>
        </div>
        <Flex gap={8}>
          <Button
            aria-label="Refresh"
            loading={isFetching}
            icon={<ReloadOutlined />}
            onClick={refetch}
          />
          {manager && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                warn("");
                create(true);
              }}
            >
              Add locker
            </Button>
          )}
        </Flex>
      </Flex>
      <Tabs
        items={[
          { key: "slots", label: "Locker view", children: grid },
          {
            key: "mine",
            label: "My bookings",
            children: (
              <Table
                rowKey="id"
                scroll={{ x: 600 }}
                dataSource={schedule.filter((b) => b.is_mine)}
                columns={[
                  { title: "Locker / Key", dataIndex: "place" },
                  { title: "Start", dataIndex: "starts_at", render: fmt },
                  { title: "End", dataIndex: "ends_at", render: fmt },
                  {
                    title: "Status",
                    render: (_, b) => (
                      <Button
                        onClick={() => {
                          choose(b.locker);
                          open(b.slot);
                        }}
                      >
                        {b.is_collected ? "Collected" : "Confirmed"} · View
                      </Button>
                    ),
                  },
                ]}
              />
            ),
          },
          ...(manager
            ? [
                {
                  key: "history",
                  label: "Recent activity",
                  children: (
                    <Table
                      rowKey="id"
                      scroll={{ x: 600 }}
                      dataSource={data.history}
                      columns={[
                        { title: "Time", dataIndex: "created_at", render: fmt },
                        { title: "Locker / Slot", dataIndex: "place" },
                        { title: "Action", dataIndex: "action" },
                        { title: "Holder", dataIndex: "holder" },
                        { title: "Recorded by", dataIndex: "actor" },
                      ]}
                    />
                  ),
                },
              ]
            : []),
        ]}
      />
      <Modal
        title="Add locker"
        open={creating}
        destroyOnHidden
        footer={null}
        onCancel={() => create(false)}
      >
        {message}
        <Form
          layout="vertical"
          initialValues={{ count: 20 }}
          onFinish={(v) => act("locker", v)}
        >
          <Form.Item label="Locker name" name="name" rules={required}>
            <Input maxLength={100} />
          </Form.Item>
          <Form.Item label="Location" name="location" rules={required}>
            <Input maxLength={120} />
          </Form.Item>
          <Form.Item label="Number of slots" name="count" rules={required}>
            <InputNumber min={1} max={500} precision={0} />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={isLoading}>
            Create locker
          </Button>
        </Form>
      </Modal>
      <Drawer
        title={locker?.name + " · Slot " + slot?.number}
        open={!!slot}
        onClose={() => select(undefined)}
        destroyOnHidden
      >
        {message}
        {slot && !key && manager && (
          <Form layout="vertical" onFinish={(v) => act("assign", v)}>
            <Form.Item label="Key code" name="code" rules={required}>
              <Input maxLength={50} />
            </Form.Item>
            <Form.Item label="Key name" name="name" rules={required}>
              <Input maxLength={100} />
            </Form.Item>
            <Form.Item label="Category" name="category" rules={required}>
              <Select
                options={["Cabinet", "Rack", "Room", "Equipment", "Other"].map(
                  (value) => ({ value }),
                )}
              />
            </Form.Item>
            <Button type="primary" loading={isLoading} htmlType="submit">
              Assign present key
            </Button>
          </Form>
        )}
        {key && slot && (
          <Flex vertical gap={14}>
            <Typography.Title level={4}>
              {key.name} · {key.code}
            </Typography.Title>
            <div>
              <Tag color={status(slot)[1]}>{status(slot)[0]}</Tag>
              {key.category}
            </div>
            {key.loan && (
              <Alert
                type="info"
                message={
                  (key.loan.holder ? key.loan.holder + " · " : "") +
                  "Due " +
                  fmt(key.loan.due_at)
                }
              />
            )}
            {manager && key.loan && (
              <Button
                loading={isLoading}
                onClick={() => act("return", { loan: key.loan?.id })}
              >
                Record physical return
              </Button>
            )}
            <strong>Current and upcoming reservations</strong>
            {!key.bookings.length && "No reservations"}
            {key.bookings.map((b) => (
              <Card size="small" key={b.id}>
                {fmt(b.starts_at)} – {fmt(b.ends_at)}
                <br />
                {b.owner}{" "}
                {b.is_collected
                  ? "· Collected"
                  : (b.is_mine || manager) && (
                      <Button
                        type="link"
                        danger
                        loading={isLoading}
                        onClick={() => act("cancel", { booking: b.id })}
                      >
                        Cancel booking
                      </Button>
                    )}
              </Card>
            ))}
            {manager &&
              key.is_enabled &&
              !key.loan &&
              (active?.is_collected ? (
                <Tag>Returned · Reserved through {fmt(active.ends_at)}</Tag>
              ) : active ? (
                <Button
                  loading={isLoading}
                  onClick={() => act("checkout", { booking: active.id })}
                >
                  Record collection by {active.owner}
                </Button>
              ) : (
                <details>
                  <summary>Record walk-in collection</summary>
                  <Form layout="vertical" onFinish={(v) => act("checkout", v)}>
                    <Form.Item
                      label="Verified holder"
                      name="holder"
                      rules={required}
                    >
                      <Input maxLength={150} />
                    </Form.Item>
                    <Form.Item label="Due back" name="due" rules={required}>
                      <DatePicker showTime />
                    </Form.Item>
                    <Button htmlType="submit" loading={isLoading}>
                      Record checkout
                    </Button>
                  </Form>
                </details>
              ))}
            {key.is_enabled && (
              <Form
                layout="vertical"
                onFinish={(v) =>
                  act("book", { start: v.times[0], end: v.times[1] })
                }
              >
                <Form.Item
                  label="Reserve this key"
                  name="times"
                  rules={required}
                >
                  <DatePicker.RangePicker showTime format="DD MMM HH:mm" />
                </Form.Item>
                <Button
                  block
                  type="primary"
                  loading={isLoading}
                  htmlType="submit"
                >
                  Confirm booking
                </Button>
              </Form>
            )}
            {manager && (
              <Button
                disabled={!!key.loan || !!key.bookings.length}
                loading={isLoading}
                onClick={() => act("toggle", { enabled: !key.is_enabled })}
              >
                {key.is_enabled ? "Disable key" : "Enable key"}
              </Button>
            )}
          </Flex>
        )}
      </Drawer>
    </div>
  );
}
