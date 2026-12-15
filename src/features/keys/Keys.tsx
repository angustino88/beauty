import { StatusIcon } from "./StatusIcon";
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
  Spin,
  TimePicker,
  Tooltip,
} from "antd";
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
  CheckCircleFilled,
} from "@ant-design/icons";
import { nextQuarter, nextAvailable } from "./availability";
import { LockerLayout } from "./LockerLayout";
import { KeyArt } from "./KeyArt";
import "./keys.css";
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
export type Slot = {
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
  const { data, error, refetch, isFetching, fulfilledTimeStamp } =
    api.useKeyOverviewQuery(undefined, {
      pollingInterval: 20000,
      refetchOnMountOrArgChange: true,
    });
  const [send, { isLoading }] = api.useRecordKeyActionMutation();
  const [lockerId, choose] = useState<number>();
  const [slotId, select] = useState<number>();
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
  if (error)
    return (
      <Alert
        type="error"
        title="Unable to load key lockers. Check your lab access or retry."
        action={<Button onClick={refetch}>Retry</Button>}
      />
    );
  if (!data) return <Spin />;
  const { is_manager: manager, lockers } = data;
  const locker = lockers.find((l) => l.id === lockerId) ?? lockers[0];
  const slots = locker?.slots ?? [];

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
    select(id);
    showDetail(true);
    setStart(dayjs(nextQuarter(dayjs().valueOf())));
    duration(60);
    setCustom(false);
  }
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
    notify("");
    try {
      await send({
        action,
        request_id: crypto.randomUUID(),
        ...(action === "locker" ? {} : { slot: slot?.id }),
        ...values,
      }).unwrap();
      const refreshed = await refetch();
      create(false);
      notify(
        (
          {
            book: "Booking confirmed",
            assign: "Key assigned",
            cancel: "Booking cancelled",
            locker: "Locker created",
            checkout: "Collection recorded",
            return: "Return recorded",
            toggle: "Key updated",
          } as Record<string, string>
        )[action],
      );
      if (action === "locker") {
        choose(refreshed.data?.lockers.find((l) => l.name === values.name)?.id);
        filter("");
        setScope("All");
        showDetail(false);
      }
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
  const message = issue && <Alert type="error" title={issue} />;
  const mine = schedule.filter((b) => b.is_mine);
  const busy = key?.bookings.find(
    (b) => start.isBefore(dayjs(b.ends_at)) && end.isAfter(dayjs(b.starts_at)),
  );
  const loan = key?.loan;
  const conflict =
    minutes <= 0
      ? "End time must be after start time."
      : busy
        ? "Overlaps a reservation ending " + fmt(busy.ends_at)
        : loan && !dayjs(loan.due_at).isAfter(dayjs())
          ? "Return overdue. Booking resumes after return."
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
        loan?.due_at,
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
      <header>
        <div>
          <h1>Key management</h1>
          <small>
            Manual records ·{" "}
            {fulfilledTimeStamp
              ? "Refreshed " + dayjs(fulfilledTimeStamp).format("HH:mm:ss")
              : "Local time"}
          </small>
        </div>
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
      </header>
      <nav aria-label="Key management">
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
          <Empty description="No lockers configured" />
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
                <Empty description="No matching slots" />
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
                    <Alert closable showIcon type="success" title={notice} />
                  )}
                  {slot && !key && manager && (
                    <Form layout="vertical" onFinish={(v) => act("assign", v)}>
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
                        <Alert
                          type="info"
                          title={
                            (loan.holder ? loan.holder + " · " : "") +
                            "Due " +
                            fmt(loan.due_at)
                          }
                          action={
                            manager ? (
                              <Button
                                loading={isLoading}
                                onClick={() => act("return", { loan: loan.id })}
                              >
                                Record return
                              </Button>
                            ) : undefined
                          }
                        />
                      )}
                      {key.is_enabled && (
                        <>
                          <div className="ks-between">
                            <h3>Reserve key</h3>
                            <small>{start.format("ddd, D MMM YYYY")}</small>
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
                                format="D MMM YYYY"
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
                                format="D MMM YYYY HH:mm"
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
                                      {dayjs(suggested).format("D MMM, HH:mm")}
                                    </button>
                                  )}
                                </span>
                              ) : (
                                <>
                                  <CheckCircleFilled /> Available · Ends{" "}
                                  {end.format(
                                    start.isSame(end, "day")
                                      ? "HH:mm"
                                      : "D MMM, HH:mm",
                                  )}
                                </>
                              )}
                            </span>
                            <Button
                              type="primary"
                              size="large"
                              loading={isLoading}
                              disabled={!!conflict}
                              onClick={() => act("book", { start, end })}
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
                                {dayjs(b.starts_at).format("D MMM, HH:mm")} –{" "}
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
                                {b.is_mine ? "You" : b.owner || "Reserved"}
                                {b.is_collected ? " · Collected" : ""}
                              </small>
                            </div>
                            {!b.is_collected && (b.is_mine || manager) && (
                              <Popconfirm
                                title="Cancel this booking?"
                                okText="Cancel booking"
                                cancelText="Keep"
                                onConfirm={() =>
                                  act("cancel", { booking: b.id })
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
                                      act("checkout", { booking: active.id })
                                    }
                                  >
                                    Record collection by {active.owner}
                                  </Button>
                                )
                              ) : (
                                <details>
                                  <summary>Record walk-in collection</summary>
                                  <Form
                                    layout="vertical"
                                    onFinish={(v) => act("checkout", v)}
                                  >
                                    <Form.Item
                                      name="holder"
                                      label="Verified holder"
                                      rules={required}
                                    >
                                      <Input maxLength={150} />
                                    </Form.Item>
                                    <Form.Item
                                      name="due"
                                      label="Return by"
                                      rules={required}
                                    >
                                      <DatePicker showTime />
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
                            <Button
                              type="text"
                              disabled={!!loan || !!key.bookings.length}
                              loading={isLoading}
                              onClick={() =>
                                act("toggle", { enabled: !key.is_enabled })
                              }
                            >
                              {key.is_enabled ? "Disable key" : "Enable key"}
                            </Button>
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
            data.history.length ? (
              data.history.map((h) => (
                <div key={h.id} className="ks-event">
                  <HistoryOutlined />
                  <div>
                    <strong>
                      {h.place} · {h.action}
                    </strong>
                    <small>
                      {fmt(h.created_at)} · Recorded by {h.actor}
                      {h.holder && " · Holder " + h.holder}
                    </small>
                  </div>
                </div>
              ))
            ) : (
              <Empty description="No recorded activity" />
            )
          ) : mine.length ? (
            mine.map((b) => (
              <button
                key={b.id}
                className="ks-event"
                onClick={() => {
                  choose(b.locker);
                  filter("");
                  setScope("All");
                  setTab("Keys");
                  focusSlot(b.slot);
                }}
              >
                <span className="ks-date">
                  {dayjs(b.starts_at).format("DD")}
                  <small>{dayjs(b.starts_at).format("MMM")}</small>
                </span>
                <div>
                  <strong>{b.place}</strong>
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
            <Empty description="No upcoming bookings" />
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
    </section>
  );
}
