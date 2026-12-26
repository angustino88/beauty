import { StatusIcon } from "./StatusIcon";
import { PageHeader } from "@/components/layout/PageHeader";
import { useState } from "react";
import {
  Alert,
  Button,
  DatePicker,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  TimePicker,
  Tooltip,
} from "@/components/ui/controls";
import { InlineAlert } from "@/shared/notifications";
import {
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  KeyOutlined,
  CalendarOutlined,
  HistoryOutlined,
  InboxOutlined,
  DatabaseOutlined,
  RightOutlined,
  ClockCircleOutlined,
  EnvironmentOutlined,
  ArrowLeftOutlined,
  CheckOutlined,
  MinusOutlined,
} from "@/shared/icons";
import { nextQuarter, nextAvailable } from "./availability";
import { LockerLayout } from "./LockerLayout";
import { KeyArt } from "./KeyArt";
import "./keys.css";
import dayjs from "dayjs";
import { usePermission } from "@/features/auth/hooks/useCan";
import { failureMessage, keysApi, type Slot } from "./api";
import { attemptKeys } from "./idempotency";
import { ContentLoader } from '@/shared/components/ContentLoader';

const fmt = (v: string) => dayjs(v).format("DD MMM YYYY, HH:mm");
const current = (b: { starts_at: string; ends_at: string }) =>
  dayjs(b.starts_at).valueOf() <= Date.now() &&
  dayjs(b.ends_at).valueOf() > Date.now();
function status({ key: k }: Slot) {
  if (!k) return ["Unassigned", "default"];
  if (!k.is_enabled) return ["Disabled", "default"];
  if (k.loan)
    return dayjs(k.loan.due_at).isAfter(dayjs())
      ? ["Checked out", "blue"]
      : ["Overdue", "red"];
  if (k.bookings.some(current)) return ["Reserved", "cyan"];
  return ["Available", "green"];
}
const hours = (minutes: number) =>
  minutes % 60
    ? minutes + " minutes"
    : minutes / 60 + (minutes === 60 ? " hour" : " hours");
const attempts = attemptKeys();
const required = [{ required: true }];
export default function Keys() {
  const manager = usePermission("lab_operations.manage");
  const lockerList = keysApi.useKeyLockersQuery(undefined, {
    pollingInterval: 60000,
  });
  const { data: policy } = keysApi.useKeyPolicyQuery();
  const myBookings = keysApi.useMyKeyBookingsQuery(undefined, {
    pollingInterval: 20000,
  });
  const events = keysApi.useKeyEventsQuery(undefined, { skip: !manager });
  const [createLocker] = keysApi.useCreateKeyLockerMutation();
  const [assignKey] = keysApi.useAssignKeyMutation();
  const [updateKey] = keysApi.useUpdateKeyMutation();
  const [bookKey] = keysApi.useBookKeyMutation();
  const [cancelBooking] = keysApi.useCancelKeyBookingMutation();
  const [checkOut] = keysApi.useCheckOutKeyMutation();
  const [closeLoan] = keysApi.useCloseKeyLoanMutation();
  const [isLoading, setLoading] = useState(false);
  const [lockerId, choose] = useState<number>();
  const lockers = lockerList.data ?? [];
  const locker = lockers.find((l) => l.id === lockerId) ?? lockers[0];
  const board = keysApi.useKeyLockerBoardQuery(locker?.id ?? 0, {
    skip: !locker,
    pollingInterval: 20000,
    refetchOnMountOrArgChange: true,
  });
  const { error, isFetching, fulfilledTimeStamp } = board;
  const refetch = () => {
    lockerList.refetch();
    if (locker) board.refetch();
    myBookings.refetch();
    if (manager) events.refetch();
  };
  const [slotId, select] = useState<number>();
  const [pendingSlot, setPendingSlot] = useState<number>();
  const [creating, create] = useState(false);
  const [issue, warn] = useState("");
  const [search, filter] = useState("");

  const [tab, setTab] = useState("Keys");
  const [scope, setScope] = useState("All");
  const [notice, notify] = useState("");
  const [mobileDetail, showDetail] = useState(false);
  const [start, updateStart] = useState(() =>
    dayjs(nextQuarter(dayjs().valueOf())),
  );
  const [custom, setCustom] = useState(false);
  const [minutes, updateMinutes] = useState(60);
  function setStart(value: typeof start) {
    notify("");
    warn("");
    updateStart(value);
  }
  function duration(value: number) {
    notify("");
    warn("");
    updateMinutes(value);
  }
  if (error || lockerList.error)
    return (
      <div className="tw:flex tw:flex-col tw:gap-4">
        <PageHeader title="Keys" />
        <InlineAlert
          variant="error"
          title="Unable to load key lockers. Check your lab access or retry."
          action={<Button onClick={refetch}>Retry</Button>}
        />
      </div>
    );
  if (!lockerList.data || (locker && !board.data)) return <ContentLoader rows={6} label="Loading key lockers" />;
  const slots = board.data?.slots ?? [];

  const physical = tab === "Locker";
  const visible = physical
    ? slots
    : slots.filter(
        (s) =>
          (scope === "All" || status(s)[0] === scope) &&
          [
            s.number,
            String(s.number).padStart(2, "0"),
            s.key?.name,
            s.key?.code,
            s.key?.category,
          ]
            .join(" ")
            .toLowerCase()
            .includes(search.toLowerCase()),
      );
  const slot =
    (pendingSlot !== undefined
      ? visible.find((s) => s.number === pendingSlot)
      : undefined) ??
    visible.find((s) => s.id === slotId) ??
    visible.find((s) => s.key) ??
    visible[0];
  const end = start.add(minutes, "minute");
  function clear() {
    warn("");
    notify("");
    showDetail(false);
  }
  function focusSlot(id: number) {
    clear();
    setPendingSlot(undefined);
    select(id);
    showDetail(true);
    setStart(dayjs(nextQuarter(dayjs().valueOf())));
    duration(60);
    setCustom(false);
  }
  const key = slot?.key;
  // Collectable: in progress, or starting within the early pickup window.
  const pickupFrom = dayjs().add(policy?.early_pickup_minutes ?? 15, "minute");
  const active = key?.bookings.find(
    (b) =>
      !dayjs(b.starts_at).isAfter(pickupFrom) &&
      dayjs(b.ends_at).isAfter(dayjs()),
  );
  async function act(
    name: string,
    done: string,
    write: (idempotencyKey: string) => Promise<unknown>,
    signature: unknown = {},
  ) {
    warn("");
    notify("");
    setLoading(true);
    try {
      // The same attempt keeps its Idempotency-Key, so a retry after a lost response cannot write twice.
      await write(attempts.keyFor(JSON.stringify([name, signature])));
      attempts.settle();
      create(false);
      notify(done);
      return true;
    } catch (e) {
      warn(failureMessage(e));
      return false;
    } finally {
      setLoading(false);
    }
  }
  async function addLocker(v: {
    name: string;
    location?: string;
    count: number;
  }) {
    let created: number | undefined;
    const ok = await act(
      "locker",
      "Locker created",
      async (idempotencyKey) => {
        const locker = await createLocker({
          name: v.name,
          location: v.location ?? "",
          slot_count: v.count,
          idempotencyKey,
        }).unwrap();
        created = locker.id;
      },
      v,
    );
    if (ok) {
      choose(created);
      filter("");
      setScope("All");
      showDetail(false);
    }
  }
  const message = issue && <InlineAlert variant="error" title={issue} />;
  const mine = myBookings.data ?? [];
  const busy = key?.bookings.find(
    (b) => start.isBefore(dayjs(b.ends_at)) && end.isAfter(dayjs(b.starts_at)),
  );
  const loan = key?.loan;
  // Mirrors the server's rules (GET key-bookings/policy) so the button explains itself; the server decides.
  const overdueUntil =
    loan && !dayjs(loan.due_at).isAfter(dayjs())
      ? dayjs().add(policy?.overdue_hold_minutes ?? 60, "minute")
      : null;
  const conflict =
    minutes <= 0
      ? "End time must be after start time."
      : policy && minutes < policy.min_duration_minutes
        ? "Reservations last at least " +
          hours(policy.min_duration_minutes) +
          "."
        : policy && minutes > policy.max_duration_minutes
          ? "Reservations last at most " +
            hours(policy.max_duration_minutes) +
            "."
          : policy && end.isAfter(dayjs().add(policy.max_horizon_days, "day"))
            ? "Reservations can end at most " +
              policy.max_horizon_days +
              " days ahead."
            : busy
              ? "Overlaps a reservation ending " + fmt(busy.ends_at)
              : overdueUntil && start.isBefore(overdueUntil)
                ? "Return overdue. Choose a start after " +
                  fmt(overdueUntil.toISOString())
                : loan && start.isBefore(dayjs(loan.due_at))
                  ? "Choose a time after " + fmt(loan.due_at)
                  : start.isBefore(dayjs().subtract(1, "minute"))
                    ? "Choose a future start time."
                    : "";
  const suggested = conflict
    ? nextAvailable(
        start.valueOf(),
        minutes,
        key?.bookings ?? [],
        overdueUntil ? overdueUntil.toISOString() : loan?.due_at,
        dayjs().valueOf(),
      )
    : null;
  const midnight = start.startOf("day");
  const span = midnight.add(1, "day").diff(midnight);
  const dayMinutes = span / 60000;
  const now = dayjs();
  const adjustStart = (minute: number) => {
    setStart(
      midnight.add(Math.min(dayMinutes - 15, Math.max(0, minute)), "minute"),
    );
  };
  const pos = (v: string) =>
    Math.min(100, Math.max(0, (100 * dayjs(v).diff(midnight)) / span));
  const ranges = [
    ...(key?.bookings ?? []).map((b) => ({
      from: b.starts_at,
      to: b.ends_at,
      label: "Reserved",
    })),
    ...(loan
      ? [{ from: dayjs().toISOString(), to: loan.due_at, label: "Checked out" }]
      : []),
    { from: start.toISOString(), to: end.toISOString(), label: "Selected" },
  ];
  function badge(s: Slot) {
    const [label, color] = status(s);
    return (
      <span className={"ks-status " + color}>
        <StatusIcon label={label} />
        {label}
      </span>
    );
  }
  return (
    <section className="ks">
      <PageHeader
        title="Keys"
        description={
          <>
            Manual records ·{" "}
            {fulfilledTimeStamp
              ? "Refreshed " + dayjs(fulfilledTimeStamp).format("HH:mm:ss")
              : "Local time"}
          </>
        }
        controls={
        <div className="ks-actions">
            <Tooltip title="Refresh locker records">
              <Button
                icon={<ReloadOutlined spin={isFetching} />}
                aria-label="Refresh"
                onClick={refetch}
              />
            </Tooltip>
            {manager && (
              <Button
                icon={<PlusOutlined />}
                onClick={() => {
                  clear();
                  create(true);
                }}
              >
                Add locker
              </Button>
            )}
          </div>
        }
      />
      <nav aria-label="Key views">
        {[
          "Keys",
          "Locker",
          "My bookings",
          ...(manager ? ["Activity"] : []),
        ].map((item, i) => (
          <button
            key={item}
            aria-label={item}
            aria-pressed={tab === item}
            onClick={() => {
              clear();
              setTab(item);
            }}
          >
            {
              [
                <KeyOutlined key="k" />,
                <InboxOutlined key="locker" />,
                <CalendarOutlined key="c" />,
                <HistoryOutlined key="h" />,
              ][i]
            }{" "}
            {item}
            {i === 2 && <b>{mine.length}</b>}
          </button>
        ))}
      </nav>
      {tab === "Keys" || physical ? (
        !locker ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No lockers configured" />
        ) : (
          <div
            className={
              "ks-work " +
              (physical ? "ks-physical " : "") +
              (mobileDetail ? "detail" : "")
            }
          >
            <aside>
              <div className="ks-tools">
                <Select
                  aria-label="Locker"
                  variant="borderless"
                  value={locker.id}
                  onChange={(id) => {
                    choose(id);
                    filter("");
                    setScope("All");
                    clear();
                  }}
                  options={lockers.map((l) => ({
                    value: l.id,
                    label: (
                      <strong>
                        <EnvironmentOutlined /> {l.location} · {l.name}
                      </strong>
                    ),
                  }))}
                />
                {!physical && (
                  <>
                    {" "}
                    <Input
                      prefix={<SearchOutlined />}
                      allowClear
                      placeholder="Search keys or slots"
                      value={search}
                      onChange={(e) => {
                        clear();
                        filter(e.target.value);
                      }}
                    />
                    <div className="ks-between">
                      <small>
                        {visible.length} of {slots.length} slots
                      </small>
                      <Select
                        aria-label="Filter by status"
                        size="small"
                        variant="borderless"
                        value={scope}
                        onChange={(v) => {
                          clear();
                          setScope(v);
                        }}
                        options={[
                          "All",
                          "Available",
                          "Reserved",
                          "Checked out",
                          "Overdue",
                          "Disabled",
                          "Unassigned",
                        ].map((value) => ({
                          value,
                          label: value === "All" ? "All statuses" : value,
                        }))}
                      />
                    </div>
                  </>
                )}
              </div>
              {physical ? (
                <LockerLayout
                  key={locker.id}
                  lockerId={locker.id}
                  name={locker.name}
                  positions={slots.map((s) => {
                    const [label, color] = status(s);
                    return { ...s, label, color };
                  })}
                  selected={slot?.id}
                  onSelect={focusSlot}
                />
              ) : (
                <div className="ks-list">
                  {visible.map((s) => (
                    <button
                      key={s.id}
                      aria-pressed={s === slot}
                      onClick={() => focusSlot(s.id)}
                    >
                      <span className="ks-icon">
                        {s.key?.category === "Rack" ? (
                          <DatabaseOutlined />
                        ) : s.key ? (
                          <InboxOutlined />
                        ) : (
                          <PlusOutlined />
                        )}
                      </span>
                      <span className="ks-label">
                        <strong>{s.key?.name ?? "Empty slot"}</strong>
                        <small>
                          Slot {String(s.number).padStart(2, "0")}{" "}
                          {s.key && " · " + s.key.code}
                        </small>
                      </span>
                      {badge(s)}
                    </button>
                  ))}
                </div>
              )}
            </aside>
            <main key={slot?.id}>
              <Button
                className="ks-back"
                type="text"
                icon={<ArrowLeftOutlined />}
                onClick={() => showDetail(false)}
              >
                {physical ? "Back to locker" : "All keys"}
              </Button>
              {!slot ? (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No matching slots" />
              ) : (
                <>
                  <div className="ks-hero">
                    <div>
                      {badge(slot)}
                      <h2>{key?.name ?? "Unassigned slot"}</h2>
                      <span>
                        Slot {String(slot.number).padStart(2, "0")}
                        {key && "  /  " + key.code + "  /  " + key.category}
                      </span>
                    </div>
                    <KeyArt number={slot.number} />
                  </div>
                  {!creating && message}
                  {notice && (
                    <Alert
                      className={
                        "ks-notice" + (/cancel/i.test(notice) ? " neutral" : "")
                      }
                      closable
                      showIcon
                      type={/cancel/i.test(notice) ? "info" : "success"}
                      icon={
                        /cancel/i.test(notice) ? (
                          <MinusOutlined />
                        ) : (
                          <CheckOutlined />
                        )
                      }
                      title={notice}
                    />
                  )}
                  {slot && !key && manager && (
                    <Form<{ code: string; name: string; category: string }>
                      layout="vertical"
                      onFinish={(v) =>
                        act(
                          "assign",
                          "Key assigned",
                          (idempotencyKey) =>
                            assignKey({
                              slot_id: slot.id,
                              ...v,
                              idempotencyKey,
                            }).unwrap(),
                          { slot: slot.id, ...v },
                        )
                      }
                    >
                      <Form.Item label="Key code" name="code" rules={required}>
                        <Input maxLength={50} />
                      </Form.Item>
                      <Form.Item label="Key name" name="name" rules={required}>
                        <Input maxLength={100} />
                      </Form.Item>
                      <Form.Item
                        label="Category"
                        name="category"
                        rules={required}
                      >
                        <Select
                          options={[
                            "Cabinet",
                            "Rack",
                            "Room",
                            "Equipment",
                            "Other",
                          ].map((value) => ({ value }))}
                        />
                      </Form.Item>
                      <Button
                        type="primary"
                        loading={isLoading}
                        htmlType="submit"
                      >
                        Assign present key
                      </Button>
                    </Form>
                  )}
                  {key && (
                    <>
                      {loan && (
                        <InlineAlert
                          variant="info"
                          title={
                            (loan.holder_name ? loan.holder_name + " · " : "") +
                            "Due " +
                            fmt(loan.due_at)
                          }
                          action={
                            manager ? (
                              <span className="ks-actions">
                                <Button
                                  loading={isLoading}
                                  onClick={() =>
                                    act(
                                      "return",
                                      "Return recorded",
                                      (idempotencyKey) =>
                                        closeLoan({
                                          id: loan.id,
                                          idempotencyKey,
                                        }).unwrap(),
                                      loan.id,
                                    )
                                  }
                                >
                                  Record return
                                </Button>
                                <Popconfirm
                                  title="Record this key as lost?"
                                  description="The key is disabled and its upcoming reservations are cancelled."
                                  okText="Mark lost"
                                  okButtonProps={{ danger: true }}
                                  cancelText="Keep"
                                  onConfirm={() =>
                                    act(
                                      "lost",
                                      "Key recorded as lost",
                                      (idempotencyKey) =>
                                        closeLoan({
                                          id: loan.id,
                                          lost: true,
                                          idempotencyKey,
                                        }).unwrap(),
                                      loan.id,
                                    )
                                  }
                                >
                                  <Button
                                    type="text"
                                    danger
                                    loading={isLoading}
                                  >
                                    Mark lost
                                  </Button>
                                </Popconfirm>
                              </span>
                            ) : undefined
                          }
                        />
                      )}
                      {key.is_enabled && (
                        <>
                          <div className="ks-between">
                            <h3>Reserve key</h3>
                            <small>{start.format("ddd, DD MMM YYYY")}</small>
                          </div>
                          <div
                            className={"ks-track" + (conflict ? " clash" : "")}
                          >
                            {now.isSame(start, "day") && (
                              <span
                                aria-hidden="true"
                                className="ks-now"
                                style={{ left: pos(now.toISOString()) + "%" }}
                              />
                            )}
                            <input
                              type="range"
                              aria-label="Booking start on timeline"
                              title="Click or drag to set the start time in 15-minute steps"
                              aria-valuetext={start.format("HH:mm")}
                              min={0}
                              max={dayMinutes - 15}
                              step={15}
                              value={
                                Math.round(
                                  start.diff(midnight, "minute") / 15,
                                ) * 15
                              }
                              onChange={(e) => adjustStart(+e.target.value)}
                            />
                            {ranges.map(
                              ({ from, to, label }, i) =>
                                pos(to) > pos(from) && (
                                  <i
                                    key={i}
                                    aria-hidden="true"
                                    className={
                                      label === "Selected" ? "selected" : ""
                                    }
                                    style={{
                                      left: pos(from) + "%",
                                      width: pos(to) - pos(from) + "%",
                                    }}
                                  />
                                ),
                            )}
                          </div>
                          <div className="ks-hours">
                            {Array.from({ length: 7 }, (_, i) => i).map((t) => (
                              <span key={t}>
                                {t === 6
                                  ? "24:00"
                                  : midnight
                                      .add(
                                        Math.round((t * dayMinutes) / 6),
                                        "minute",
                                      )
                                      .format("HH:mm")}
                              </span>
                            ))}
                          </div>
                          <div className="ks-legend">
                            <span>Your selection</span>
                            <span>Unavailable</span>
                            <button
                              type="button"
                              className="ks-soon"
                              onClick={() => {
                                setStart(dayjs(nextQuarter(dayjs().valueOf())));
                              }}
                            >
                              Start soon
                            </button>
                          </div>
                          <div className="ks-fields">
                            <label>
                              Date
                              <DatePicker
                                allowClear={false}
                                value={start}
                                disabledDate={(d) => d.isBefore(dayjs(), "day")}
                                format="DD MMM YYYY"
                                onChange={(d) =>
                                  d &&
                                  setStart(
                                    d.hour(start.hour()).minute(start.minute()),
                                  )
                                }
                              />
                            </label>
                            <label>
                              Start time
                              <TimePicker
                                allowClear={false}
                                format="HH:mm"
                                needConfirm={false}
                                value={start}
                                onChange={(d) =>
                                  d &&
                                  setStart(
                                    start.hour(d.hour()).minute(d.minute()),
                                  )
                                }
                              />
                            </label>
                            <label>
                              Duration
                              <Select
                                value={custom ? 0 : minutes}
                                onChange={(v) => {
                                  setCustom(v === 0);
                                  if (v) duration(v);
                                }}
                                options={[
                                  0, 15, 30, 45, 60, 90, 120, 180, 240, 480,
                                  720, 1440, 2880,
                                ].map((value) => ({
                                  value,
                                  label:
                                    value === 0
                                      ? "Custom"
                                      : value < 60
                                        ? value + " min"
                                        : value / 60 +
                                          (value === 60 ? " hour" : " hours"),
                                }))}
                              />
                            </label>
                          </div>
                          {custom && (
                            <label>
                              End date and time{" "}
                              <DatePicker
                                showTime={{ format: "HH:mm" }}
                                format="DD MMM YYYY, HH:mm"
                                allowClear={false}
                                value={end}
                                disabledDate={(d) => d.isBefore(start, "day")}
                                onChange={(d) =>
                                  d && duration(d.diff(start, "minute"))
                                }
                              />
                            </label>
                          )}
                          <div className="ks-confirm">
                            <span>
                              {conflict ? (
                                <span role="alert">
                                  {conflict}
                                  {suggested !== null && (
                                    <button
                                      className="ks-suggest"
                                      type="button"
                                      onClick={() => {
                                        warn("");
                                        notify("");
                                        setStart(dayjs(suggested));
                                      }}
                                    >
                                      Use next opening ·{" "}
                                      {dayjs(suggested).format("DD MMM, HH:mm")}
                                    </button>
                                  )}
                                </span>
                              ) : (
                                <span className="ks-status green">
                                  <i className="ks-dot" aria-hidden="true" />
                                  Free until{" "}
                                  {end.format(
                                    start.isSame(end, "day")
                                      ? "HH:mm"
                                      : "D MMM, HH:mm",
                                  )}
                                </span>
                              )}
                            </span>
                            <Button
                              type="primary"
                              size="large"
                              loading={isLoading}
                              disabled={!!conflict}
                              onClick={() => {
                                const body = {
                                  key_id: key.id,
                                  starts_at: start.toISOString(),
                                  ends_at: end.toISOString(),
                                };
                                act(
                                  "book",
                                  "Booking confirmed",
                                  (idempotencyKey) =>
                                    bookKey({
                                      ...body,
                                      idempotencyKey,
                                    }).unwrap(),
                                  body,
                                );
                              }}
                            >
                              Confirm booking
                            </Button>
                          </div>
                        </>
                      )}
                      <div className="ks-section">
                        <h3>Reservations</h3>
                        {!key.bookings.length && (
                          <small>No current or upcoming reservations</small>
                        )}
                        {key.bookings.map((b) => (
                          <div className="ks-event" key={b.id}>
                            <ClockCircleOutlined />
                            <div>
                              <strong>
                                {dayjs(b.starts_at).format("DD MMM, HH:mm")} –{" "}
                                {dayjs(b.ends_at).format(
                                  dayjs(b.ends_at).isSame(
                                    dayjs(b.starts_at),
                                    "day",
                                  )
                                    ? "HH:mm"
                                    : "D MMM, HH:mm",
                                )}
                              </strong>
                              <small>
                                {b.is_mine ? "You" : b.owner_name || "Reserved"}
                                {b.is_collected ? " · Collected" : ""}
                              </small>
                            </div>
                            {!b.is_collected && (b.is_mine || manager) && (
                              <Popconfirm
                                title="Cancel this booking?"
                                okText="Cancel booking"
                                cancelText="Keep"
                                onConfirm={() =>
                                  act(
                                    "cancel",
                                    "Booking cancelled",
                                    (idempotencyKey) =>
                                      cancelBooking({
                                        id: b.id,
                                        idempotencyKey,
                                      }).unwrap(),
                                    b.id,
                                  )
                                }
                              >
                                <Button type="text" danger>
                                  Cancel
                                </Button>
                              </Popconfirm>
                            )}
                          </div>
                        ))}
                      </div>
                      {manager && (
                        <div className="ks-section">
                          <h3>Locker operations</h3>
                          <div className="ks-actions">
                            {key.is_enabled &&
                              !loan &&
                              (active ? (
                                !active.is_collected && (
                                  <Button
                                    loading={isLoading}
                                    onClick={() =>
                                      act(
                                        "checkout",
                                        "Collection recorded",
                                        (idempotencyKey) =>
                                          checkOut({
                                            key_id: key.id,
                                            booking_id: active.id,
                                            idempotencyKey,
                                          }).unwrap(),
                                        active.id,
                                      )
                                    }
                                  >
                                    Record collection by {active.owner_name}
                                  </Button>
                                )
                              ) : (
                                <details>
                                  <summary>Record walk-in collection</summary>
                                  <Form
                                    layout="vertical"
                                    onFinish={(v: {
                                      holder_name: string;
                                      due_at: dayjs.Dayjs;
                                    }) => {
                                      const body = {
                                        key_id: key.id,
                                        holder_name: v.holder_name,
                                        due_at: v.due_at.toISOString(),
                                      };
                                      act(
                                        "walk-in",
                                        "Collection recorded",
                                        (idempotencyKey) =>
                                          checkOut({
                                            ...body,
                                            idempotencyKey,
                                          }).unwrap(),
                                        body,
                                      );
                                    }}
                                  >
                                    <Form.Item
                                      name="holder_name"
                                      label="Verified holder"
                                      rules={required}
                                    >
                                      <Input maxLength={150} />
                                    </Form.Item>
                                    <Form.Item
                                      name="due_at"
                                      label="Return by"
                                      rules={required}
                                      extra={
                                        policy &&
                                        "At most " +
                                          hours(policy.max_walk_in_minutes) +
                                          ", before the next reservation."
                                      }
                                    >
                                      <DatePicker
                                        showTime={{ format: "HH:mm" }}
                                        format="DD MMM YYYY, HH:mm"
                                        disabledDate={(d) =>
                                          d.isBefore(dayjs(), "day")
                                        }
                                      />
                                    </Form.Item>
                                    <Button
                                      htmlType="submit"
                                      loading={isLoading}
                                    >
                                      Record checkout
                                    </Button>
                                  </Form>
                                </details>
                              ))}
                            {key.is_enabled &&
                            key.bookings.some((b) => !b.is_collected) ? (
                              <Popconfirm
                                title="Disable this key?"
                                description={
                                  "This also cancels " +
                                  key.bookings.filter((b) => !b.is_collected)
                                    .length +
                                  " upcoming reservation(s)."
                                }
                                okText="Disable and cancel"
                                okButtonProps={{ danger: true }}
                                cancelText="Keep"
                                onConfirm={() =>
                                  act("disable", "Key disabled", () =>
                                    updateKey({
                                      id: key.id,
                                      is_enabled: false,
                                      cancel_bookings: true,
                                    }).unwrap(),
                                  )
                                }
                              >
                                <Button type="text" loading={isLoading}>
                                  Disable key
                                </Button>
                              </Popconfirm>
                            ) : (
                              <Button
                                type="text"
                                loading={isLoading}
                                onClick={() =>
                                  act("toggle", "Key updated", () =>
                                    updateKey({
                                      id: key.id,
                                      is_enabled: !key.is_enabled,
                                    }).unwrap(),
                                  )
                                }
                              >
                                {key.is_enabled ? "Disable key" : "Enable key"}
                              </Button>
                            )}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
            </main>
          </div>
        )
      ) : (
        <div className="ks-agenda">
          <h2>{tab === "Activity" ? "Recent activity" : "My bookings"}</h2>
          {tab === "Activity" ? (
            events.data?.length ? (
              events.data.map((h) => (
                <div key={h.id} className="ks-event">
                  <HistoryOutlined />
                  <div>
                    <strong>
                      {h.locker_name}
                      {h.slot_number !== null && " / " + h.slot_number} ·{" "}
                      {h.action.label}
                    </strong>
                    <small>
                      {fmt(h.created_at)} · Recorded by {h.actor_name}
                      {h.holder_name && " · Holder " + h.holder_name}
                    </small>
                  </div>
                </div>
              ))
            ) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No recorded activity" />
            )
          ) : mine.length ? (
            mine.map((b) => (
              <button
                key={b.id}
                className="ks-event"
                onClick={() => {
                  choose(b.locker.id);
                  filter("");
                  setScope("All");
                  setTab("Keys");
                  setPendingSlot(b.slot_number);
                  showDetail(true);
                }}
              >
                <span className="ks-date">
                  {dayjs(b.starts_at).format("DD")}
                  <small>{dayjs(b.starts_at).format("MMM")}</small>
                </span>
                <div>
                  <strong>
                    {b.locker.name} · {b.slot_number} / {b.key.name}
                  </strong>
                  <small>
                    {fmt(b.starts_at)} –{" "}
                    {dayjs(b.ends_at).format(
                      dayjs(b.starts_at).isSame(dayjs(b.ends_at), "day")
                        ? "HH:mm"
                        : "D MMM, HH:mm",
                    )}
                  </small>
                </div>
                <span className="ks-status green">
                  <StatusIcon label="Confirmed" />
                  {b.is_collected
                    ? "Collected"
                    : current(b)
                      ? "Active"
                      : "Confirmed"}
                </span>
                <RightOutlined />
              </button>
            ))
          ) : (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No upcoming bookings" />
          )}
        </div>
      )}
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
          onFinish={addLocker}
        >
          <Form.Item label="Locker name" name="name" rules={required}>
            <Input maxLength={100} />
          </Form.Item>
          <Form.Item label="Location" name="location">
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
    </section>
  );
}
