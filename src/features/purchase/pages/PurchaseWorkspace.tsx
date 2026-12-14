import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Alert, Button, Empty, Form, Input, Modal, Popconfirm, Select, Space, Spin, Table, Tag } from 'antd';
import { LinkOutlined, TeamOutlined, DownloadOutlined, PlusOutlined } from '@ant-design/icons';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import { formatMoney } from '@/features/finance/components/formatMoney';
import { useSharedOrdersQuery, useWorkspaceMutation, type Grant, type Workspace } from '../workspaceApi';
import { WorkspaceLine, type Draft } from '../components/WorkspaceLine';
import type { IPurchaseItem } from '../types';
import styles from '../components/PurchaseDetail.module.css';

const roles = [
  { value: 'viewer', label: 'Viewer' },
  { value: 'editor', label: 'Editor' },
];
const inbox = '/shared-purchases';
const verbs: Record<string, string> = {
  create: 'added',
  update: 'updated',
  delete: 'removed',
  editor: 'granted editor access',
  viewer: 'granted viewer access',
  remove: 'removed access',
  export: 'requested an Excel export',
};

function Inbox() {
  const [page, setPage] = useState(1);
  const { currentData, isFetching, isError, refetch } = useSharedOrdersQuery(page, {
    pollingInterval: 15000,
    skipPollingIfUnfocused: true,
  });
  return (
    <main className={styles.body}>
      <h1 className={styles.supplier}>Shared with me</h1>
      {isError ? (
        <Alert
          type="error"
          message="Unable to load shared orders"
          action={<Button onClick={refetch}>Retry</Button>}
        />
      ) : (
        <Table
          rowKey={(row) => row.purchase.id}
          dataSource={currentData?.orders ?? []}
          loading={isFetching && !currentData}
          locale={{ emptyText: <Empty description="No purchase orders have been shared with you" /> }}
          pagination={{
            current: page,
            pageSize: 25,
            total: currentData?.count,
            showSizeChanger: false,
            onChange: setPage,
          }}
          scroll={{ x: 650 }}
          columns={[
            {
              title: 'Purchase order',
              render: (_, row) => (
                <Link to={inbox + '/' + row.purchase.id}>
                  {row.purchase.purchase_order_number || 'Order #' + row.purchase.id}
                </Link>
              ),
            },
            { title: 'Supplier', dataIndex: ['purchase', 'supplier'] },
            { title: 'Order date', dataIndex: ['purchase', 'purchase_date'] },
            { title: 'Status', dataIndex: ['purchase', 'status_label'] },
            { title: 'Access', dataIndex: 'role' },
          ]}
        />
      )}
    </main>
  );
}

function WorkspaceView({ id }: { id: number }) {
  const [request] = useWorkspaceMutation();
  const [data, setData] = useState<Workspace>();
  const [offline, setOffline] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [draft, setDraft] = useState<Draft>();
  const [invite] = Form.useForm<{ username: string; role: Grant }>();
  const current = useRef<Workspace | undefined>(undefined);
  const sequence = useRef({ value: 0 });
  const writing = useRef(false);
  const polling = useRef(false);

  // Ignore late poll responses once an edit, access change or newer request has started.
  const run = useCallback(
    async (body: Parameters<typeof request>[0]['body']) => {
      const sync = body.workspace_action === 'sync';
      if (writing.current || (sync && polling.current)) return;
      const token = ++sequence.current.value;
      if (sync) polling.current = true;
      else {
        writing.current = true;
        setBusy(true);
      }
      const operation = request({ id, body });
      try {
        const result = await operation.unwrap();
        if (sequence.current.value !== token) return;
        const next = { ...result, lines: result.lines ?? current.current?.lines ?? [] };
        current.current = next;
        setData(next);
        setOffline(false);
        setUnavailable(false);
        return next;
      } catch (error) {
        if (sequence.current.value !== token) return;
        const status = (error as { status?: number }).status;
        if (sync && (status === 403 || status === 404 || status === 401)) {
          setUnavailable(true);
          setData(undefined);
          current.current = undefined;
          setDraft(undefined);
          setSharing(false);
        } else if (sync) setOffline(true);
        else
          notify.error(
            status === 412
              ? 'This order changed. Compare the latest values before retrying.'
              : getApiErrorMessage(error, 'Could not save this change.'),
          );
      } finally {
        operation.reset();
        if (sync) polling.current = false;
        else {
          writing.current = false;
          setBusy(false);
        }
      }
    },
    [request, id],
  );
  const refresh = useCallback(
    () => run({ workspace_action: 'sync', version: current.current?.order.version }),
    [run],
  );
  useEffect(() => {
    if (unavailable) return;
    const sequenceCounter = sequence.current;
    const sync = () => {
      if (!document.hidden) void refresh();
    };
    sync();
    const interval = window.setInterval(sync, 3000);
    document.addEventListener('visibilitychange', sync);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', sync);
      sequenceCounter.value++;
      polling.current = false;
    };
  }, [refresh, unavailable]);

  const back = <Link to={inbox}>← Shared with me</Link>;
  if (unavailable)
    return (
      <main className={styles.body}>
        {back}
        <Alert
          type="warning"
          message="Order unavailable. Check your access with the person who shared it."
          action={<Button onClick={() => setUnavailable(false)}>Try again</Button>}
        />
      </main>
    );
  if (!data)
    return (
      <main className={styles.body}>
        {back}
        {offline ? <Alert message="Unable to connect. Retrying…" type="warning" /> : <Spin />}
      </main>
    );
  const { order, role, online, members, activity } = data;
  const lines = data.lines ?? [];
  const editable = role !== 'viewer' && order.status === 'draft';
  const incomplete = order.item_count !== lines.length;
  const money = (amount: number) => formatMoney(amount, order.currency);
  const total = lines.reduce((sum, item) => sum + Math.round(Number(item.line_value) * 100), 0) / 100;

  async function changeAccess(username: string, role: Grant | 'remove') {
    if (await run({ workspace_action: 'share', username, role })) {
      invite.resetFields();
      notify.success(role === 'remove' ? 'Access removed' : 'Access saved. The order is in Shared with me.');
    } else await refresh();
  }
  async function exportFile() {
    const result = await run({ workspace_action: 'export', version: order.version });
    if (!result) {
      await refresh();
      return;
    }
    try {
      const { downloadPurchase } = await import('../workbook');
      await downloadPurchase(result.order, result.lines);
    } catch {
      notify.error('Unable to create a complete Excel file.');
    }
  }
  function start(item?: IPurchaseItem) {
    setDraft({ item, version: item ? item.version : order.version, currency: order.currency });
  }
  async function save(line: object, version?: number) {
    const result = await run({
      workspace_action: draft?.item ? 'edit' : 'add',
      line,
      version,
      item_id: draft?.item?.id,
    });
    if (result) setDraft(undefined);
    else await refresh();
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setLinkCopied(true);
    } catch {
      notify.error('Copy the link from the address bar.');
    }
  };

  return (
    <main className={styles.body}>
      <div className={styles.identity}>
        {back}
        {role === 'manager' && <Link to={'/purchases?purchase=' + id}>Finance details</Link>}
      </div>
      <div className={styles.identity}>
        <div>
          <h1 className={styles.supplier}>
            {order.purchase_order_number || 'Order #' + id} · {order.supplier}
          </h1>
          <div className={styles.subtitle}>
            {order.purchase_date} · {order.status_label} · Version {order.version}
          </div>
        </div>
        <Space wrap>
          <Button icon={<LinkOutlined />} onClick={copy}>
            <span aria-live="polite">{linkCopied ? 'Link copied' : 'Copy link'}</span>
          </Button>
          {role === 'manager' && (
            <Button icon={<TeamOutlined />} onClick={() => setSharing(true)}>
              Share
            </Button>
          )}
          {role !== 'viewer' && (
            <Button
              icon={<DownloadOutlined />}
              onClick={exportFile}
              disabled={busy || offline || incomplete || !!draft}
            >
              Export Excel
            </Button>
          )}
        </Space>
      </div>
      <div className={styles.statusBar}>
        <Space wrap>
          <Tag color="blue">{role}</Tag>
          <span>{offline ? 'Reconnecting…' : 'Online · ' + online.join(', ')}</span>
        </Space>
        <span className={styles.statusHint}>Updates every 3 seconds</span>
      </div>
      {incomplete && (
        <Alert type="warning" message="Only the first 500 lines are available. Export disabled." />
      )}
      <section className={styles.panel}>
        <dl className={styles.metadata}>
          <div>
            <dt>Declared total</dt>
            <dd>{money(Number(order.total_amount))}</dd>
          </div>
          <div>
            <dt>Line total</dt>
            <dd>{incomplete ? '—' : money(total)}</dd>
          </div>
          <div>
            <dt>Difference</dt>
            <dd>{incomplete ? '—' : money(Number(order.total_amount) - total)}</dd>
          </div>
        </dl>
        {order.notes && <p className={styles.notes}>{order.notes}</p>}
      </section>
      <section className={styles.panel}>
        <div className={styles.panelHeading}>
          <h3>Line items ({order.item_count})</h3>
          {editable && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              disabled={offline || busy || lines.length >= 500}
              onClick={() => start()}
            >
              Add line
            </Button>
          )}
        </div>
        <Table
          rowKey="id"
          dataSource={lines}
          scroll={{ x: 890 }}
          pagination={{ pageSize: 25, hideOnSinglePage: true, showSizeChanger: false }}
          columns={[
            {
              title: 'Description',
              dataIndex: 'description',
              render: (_, item) => (
                <>
                  <strong>{item.description}</strong>
                  <div>{item.purpose}</div>
                  <div className={styles.subtitle}>{item.notes}</div>
                </>
              ),
            },
            { title: 'Priority', dataIndex: 'priority_name' },
            { title: 'Quantity', render: (_, item) => item.quantity + ' ' + (item.unit ?? '') },
            { title: 'Unit price', align: 'right', render: (_, item) => money(Number(item.unit_price)) },
            { title: 'Line value', align: 'right', render: (_, item) => money(Number(item.line_value)) },
            {
              title: editable ? 'Actions' : '',
              render: (_, item) =>
                editable && (
                  <Space>
                    <Button disabled={busy || offline} onClick={() => start(item)}>
                      Edit
                    </Button>
                    <Popconfirm
                      title={'Remove ' + item.description + '?'}
                      onConfirm={async () => {
                        await run({ workspace_action: 'delete', item_id: item.id, version: item.version });
                        await refresh();
                      }}
                    >
                      <Button danger disabled={busy || offline}>
                        Delete
                      </Button>
                    </Popconfirm>
                  </Space>
                ),
            },
          ]}
        />
      </section>
      <section className={styles.panel}>
        <div className={styles.panelHeading}>
          <h3>Recent activity</h3>
        </div>
        <div style={{ padding: '12px 20px' }}>
          {activity.length
            ? activity.map((entry, i) => (
                <p key={entry.occurred_at + i}>
                  <strong>{entry.actor}</strong> {verbs[entry.action] ?? entry.action}
                  {entry.item_id
                    ? ' line #' + entry.item_id
                    : ['create', 'update', 'delete'].includes(entry.action)
                      ? ' the order'
                      : ''}
                  <span className={styles.subtitle}> · {new Date(entry.occurred_at).toLocaleString()}</span>
                </p>
              ))
            : 'No activity yet.'}
        </div>
      </section>
      {draft && (
        <WorkspaceLine
          draft={draft}
          workspace={data}
          busy={busy || offline}
          close={() => setDraft(undefined)}
          save={save}
        />
      )}
      <Modal
        open={sharing && role === 'manager'}
        title="Share purchase order"
        footer={null}
        onCancel={() => setSharing(false)}
      >
        <p>
          Invite an active Labs user. Viewers see prices and notes. Editors can also change draft lines and
          download Excel files.
        </p>
        <Form
          form={invite}
          layout="vertical"
          initialValues={{ role: 'viewer' }}
          onFinish={({ username, role }) => changeAccess(username, role)}
        >
          <Form.Item name="username" label="Labs username" rules={[{ required: true, whitespace: true }]}>
            <Input maxLength={150} />
          </Form.Item>
          <Form.Item name="role" label="Access">
            <Select options={roles} />
          </Form.Item>
          <Button type="primary" htmlType="submit" disabled={busy || offline}>
            Grant access
          </Button>
        </Form>
        <h4>People with access</h4>
        {members.map((member) => (
          <div key={member.username} className={styles.statusBar}>
            <strong>{member.username}</strong>
            <Space>
              <Select
                disabled={busy || offline}
                value={member.role}
                options={roles}
                onChange={(value) => changeAccess(member.username, value)}
              />
              <Popconfirm title="Remove access?" onConfirm={() => changeAccess(member.username, 'remove')}>
                <Button danger disabled={busy || offline}>
                  Remove
                </Button>
              </Popconfirm>
            </Space>
          </div>
        ))}
        <p>Finance managers retain independent access. Removing access cannot recall downloaded copies.</p>
        <Button onClick={copy}>
          <span aria-live="polite">{linkCopied ? 'Link copied' : 'Copy link'}</span>
        </Button>
      </Modal>
    </main>
  );
}
export default function PurchaseWorkspace() {
  const { id } = useParams();
  if (!id) return <Inbox />;
  return Number.isSafeInteger(Number(id)) && Number(id) > 0 ? (
    <WorkspaceView key={id} id={Number(id)} />
  ) : (
    <Empty description="Invalid purchase order" />
  );
}
