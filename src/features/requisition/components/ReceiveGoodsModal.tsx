import React, { useMemo, useRef, useState } from 'react';
import { Button, Checkbox, DatePicker, Form, Input, InputNumber, Modal, Segmented, Select, Tooltip, Typography } from '@/components/ui/controls';
import { Table } from '@/components/tables/Table';
import { CheckSquareOutlined, ClearOutlined, DownOutlined, PaperClipOutlined, RightOutlined, SearchOutlined } from '@/shared/icons';
import dayjs from 'dayjs';
import { getApiErrorMessage, notify, InlineAlert } from '@/shared/notifications';
import type { IRequisitionItem, ReceiptDiscrepancy } from '../types';
import { useGetRequisitionDocumentsQuery, useRecordGoodsReceiptMutation } from '../receivingApi';
import { DISCREPANCY_OPTIONS, RECEIPT_EVIDENCE_TYPES, REJECT_ONLY_DISCREPANCIES, shortHash } from '../receivingMapper';
import { EMPTY_LINE, isEntered, lineMatches, lineProblem, outstandingOf, receiptSummary, type ReceiptLineState } from '../receiptLines';
import { UploadRequisitionDocumentModal } from './UploadRequisitionDocumentModal';
import { TableEmpty } from '@/shared/components/TableEmpty';
import tableStyles from '@/components/tables/AppTable.module.css';
import { countLabel } from '@/shared/utils/countLabel';
import styles from './ReceiveGoodsModal.module.css';

interface HeaderValues {
  received_at: dayjs.Dayjs;
  delivery_note_number?: string;
  carrier?: string;
  received_by_name?: string;
  notes?: string;
}

type LineFilter = 'open' | 'entered';

/**
 * Goods receipt (GRN): what arrived, what was accepted or rejected, and the documents that prove it.
 * Built for long orders: one compact row per line, search and bulk entry, details (serial numbers, condition,
 * what arrived) opened per line, and the totals in the footer.
 */
export const ReceiveGoodsModal: React.FC<{
  open: boolean;
  requisitionId: number;
  ifMatch: string;
  items: IRequisitionItem[];
  onClose: () => void;
}> = ({ open, requisitionId, ifMatch, items, onClose }) => {
  const [form] = Form.useForm<HeaderValues>();
  const { data: documents = [] } = useGetRequisitionDocumentsQuery(requisitionId, { skip: !open });
  const [record, { isLoading }] = useRecordGoodsReceiptMutation();
  const [lines, setLines] = useState<Record<number, ReceiptLineState>>({});
  const [selectedDocs, setSelectedDocs] = useState<number[]>([]);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<LineFilter>('open');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [openDetails, setOpenDetails] = useState<number[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  const lineNumber = useMemo(() => new Map(items.map((item, index) => [item.id, index + 1])), [items]);
  const openItems = useMemo(() => items.filter((item) => outstandingOf(item) > 0), [items]);
  const line = (id: number): ReceiptLineState => lines[id] ?? EMPTY_LINE;
  const update = (id: number, patch: Partial<ReceiptLineState>) =>
    setLines((prev) => ({ ...prev, [id]: { ...(prev[id] ?? EMPTY_LINE), ...patch } }));

  const entered = openItems.filter((item) => isEntered(line(item.id)));
  const summary = receiptSummary(openItems.map((item) => line(item.id)));
  const problems = openItems.filter((item) => isEntered(line(item.id)) && lineProblem(outstandingOf(item), line(item.id)));
  const visible = openItems.filter(
    (item) =>
      lineMatches(item, lineNumber.get(item.id) ?? 0, query) && (filter === 'open' || isEntered(line(item.id))),
  );

  const available = documents.filter((doc) => !doc.is_voided && doc.receipt_id === null);
  const hasProof = available.some((doc) => selectedDocs.includes(doc.id) && RECEIPT_EVIDENCE_TYPES.has(doc.document_type));

  /** Accept the outstanding units of these lines, as ordered. */
  const acceptOutstanding = (ids: number[]) =>
    setLines((prev) => {
      const next = { ...prev };
      openItems
        .filter((item) => ids.includes(item.id))
        .forEach((item) => {
          next[item.id] = { ...(prev[item.id] ?? EMPTY_LINE), accepted: outstandingOf(item), rejected: 0, discrepancy: 'none' };
        });
      return next;
    });
  const clearLines = (ids: number[]) =>
    setLines((prev) => {
      const next = { ...prev };
      ids.forEach((id) => delete next[id]);
      return next;
    });

  const detailsOpen = (id: number) => openDetails.includes(id) || line(id).discrepancy !== 'none';
  const toggleDetails = (id: number) =>
    setOpenDetails((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  const handleFinish = async (values: HeaderValues) => {
    if (entered.length === 0) {
      notify.error('Enter the received quantity of at least one line');
      return;
    }
    if (problems.length > 0) {
      const first = problems[0];
      notify.error(`Check line #${lineNumber.get(first.id)}: ${lineProblem(outstandingOf(first), line(first.id))}`, {
        description: problems.length > 1 ? `${countLabel(problems.length, 'line')} need a correction.` : undefined,
      });
      setFilter('entered');
      return;
    }
    if (!hasProof) {
      notify.error('Select at least one proof of delivery', { description: 'Delivery note, signed receipt, handover record, inspection report or photo.' });
      return;
    }
    try {
      const receipt = await record({
        requisitionId,
        ifMatch,
        body: {
          received_at: values.received_at.toISOString(),
          delivery_note_number: values.delivery_note_number?.trim() || undefined,
          carrier: values.carrier?.trim() || undefined,
          received_by_name: values.received_by_name?.trim() || undefined,
          notes: values.notes?.trim() || undefined,
          document_ids: selectedDocs,
          lines: entered.map((item) => ({
            item_id: item.id,
            quantity_accepted: line(item.id).accepted,
            quantity_rejected: line(item.id).rejected,
            serial_numbers: line(item.id).serials,
            condition_notes: line(item.id).notes || undefined,
            discrepancy: line(item.id).discrepancy,
            received_description: line(item.id).actual.trim() || undefined,
          })),
        },
      }).unwrap();
      notify.success(`Goods receipt ${receipt.receipt_number} recorded`);
      setLines({});
      setSelectedDocs([]);
      onClose();
    } catch (err) {
      notify.error('Unable to record goods receipt', { description: getApiErrorMessage(err, 'Reload the order and try again.') });
    }
  };

  const unit = (item: IRequisitionItem) => item.unit || 'pcs';

  const footer = (
    <div className={styles.footer}>
      <div className={styles.summary} aria-live="polite">
        <strong>{countLabel(summary.lines, 'line')}</strong>
        <span>{summary.accepted.toLocaleString()} accepted</span>
        <span>{summary.rejected.toLocaleString()} rejected</span>
        {problems.length > 0 && <span className={styles.summaryProblem}>{countLabel(problems.length, 'line')} to check</span>}
        {!hasProof && <span className={styles.summaryProblem}>No proof of delivery selected</span>}
      </div>
      <div className={styles.footerActions}>
        <Button onClick={onClose}>Cancel</Button>
        <Button type="primary" loading={isLoading} onClick={() => form.submit()}>
          Record receipt
        </Button>
      </div>
    </div>
  );

  return (
    <Modal
      title="Receive goods"
      open={open}
      width="min(1240px, 96vw)"
      style={{ top: 24 }}
      onCancel={onClose}
      footer={footer}
      destroyOnHidden
      className={styles.modal}
    >
      <div ref={scrollRef} className={styles.scroll}>
        <Form form={form} layout="vertical" onFinish={handleFinish} initialValues={{ received_at: dayjs() }} preserve={false}>
          <p className={styles.intro}>
            Record one delivery as a goods receipt note (GRN). Enter what arrived on each line; lines you leave at 0 stay outstanding.
          </p>
          <div className={styles.headerFields}>
            <Form.Item name="received_at" label="Received at" rules={[{ required: true, message: 'When did the goods arrive?' }]}>
              <DatePicker
                showTime={{ format: 'HH:mm' }}
                format="DD MMM YYYY, HH:mm"
                style={{ width: '100%' }}
                disabledDate={(d) => d.isAfter(dayjs().endOf('day'))}
              />
            </Form.Item>
            <Form.Item name="delivery_note_number" label="Delivery note no.">
              {/* First field to type in: focus lands here instead of on the close button. */}
              <Input maxLength={100} autoFocus />
            </Form.Item>
            <Form.Item name="carrier" label="Carrier / courier">
              <Input maxLength={255} />
            </Form.Item>
            <Form.Item name="received_by_name" label="Physically received by">
              <Input maxLength={255} placeholder="If not you" />
            </Form.Item>
          </div>

          <section className={styles.section} aria-label="Lines received">
            <div className={styles.toolbar}>
              <div className={styles.toolbarStart}>
                <h3 className={styles.sectionTitle}>Lines</h3>
                <Input
                  allowClear
                  size="middle"
                  prefix={<SearchOutlined />}
                  placeholder="Search lines or #number"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  className={styles.search}
                  aria-label="Search lines"
                />
                <Segmented<LineFilter>
                  value={filter}
                  onChange={setFilter}
                  options={[
                    { value: 'open', label: `Outstanding (${openItems.length})` },
                    { value: 'entered', label: `Entered (${entered.length})` },
                  ]}
                />
              </div>
              <div className={styles.toolbarEnd}>
                {selectedIds.length > 0 ? (
                  <>
                    <span className={styles.selectedCount}>{selectedIds.length} selected</span>
                    <Button icon={<CheckSquareOutlined />} onClick={() => acceptOutstanding(selectedIds)}>Accept outstanding</Button>
                    <Button icon={<ClearOutlined />} onClick={() => clearLines(selectedIds)}>Clear</Button>
                  </>
                ) : (
                  <>
                    <Button icon={<CheckSquareOutlined />} disabled={openItems.length === 0} onClick={() => acceptOutstanding(openItems.map((item) => item.id))}>
                      Receive all outstanding
                    </Button>
                    {entered.length > 0 && (
                      <Button icon={<ClearOutlined />} onClick={() => setLines({})}>Clear all</Button>
                    )}
                  </>
                )}
              </div>
            </div>

            <Table<IRequisitionItem>
              rowKey="id"
              size="small"
              className={`${tableStyles.table} ${styles.lines}`}
              pagination={visible.length > 100 ? { pageSize: 100, showSizeChanger: false, size: 'small' } : false}
              dataSource={visible}
              tableLayout="fixed"
              scroll={{ x: 960 }}
              sticky={{ offsetHeader: 56, getContainer: () => scrollRef.current ?? window }}
              rowSelection={{
                selectedRowKeys: selectedIds,
                onChange: (keys) => setSelectedIds(keys.map(Number)),
                columnWidth: 40,
              }}
              rowClassName={(item) => (isEntered(line(item.id)) ? styles.enteredRow : '')}
              expandable={{
                showExpandColumn: false,
                expandedRowKeys: visible.filter((item) => detailsOpen(item.id)).map((item) => item.id),
                expandedRowRender: (item) => (
                  <div className={styles.details}>
                    <label className={styles.detailField}>
                      <span>Serial numbers</span>
                      <Select
                        mode="tags"
                        placeholder="Type or scan, then press Enter"
                        value={line(item.id).serials}
                        onChange={(serials: string[]) => update(item.id, { serials })}
                        tokenSeparators={[',', ' ']}
                        open={false}
                        suffixIcon={null}
                      />
                    </label>
                    {line(item.id).discrepancy !== 'none' && (
                      <label className={styles.detailField}>
                        <span>What arrived <span className={styles.required}>*</span></span>
                        <Input
                          placeholder="Brand, model or specification that arrived"
                          maxLength={255}
                          value={line(item.id).actual}
                          onChange={(e) => update(item.id, { actual: e.target.value })}
                        />
                      </label>
                    )}
                    <label className={styles.detailField}>
                      <span>Condition notes</span>
                      <Input
                        placeholder="e.g. outer box damaged, contents fine"
                        value={line(item.id).notes}
                        onChange={(e) => update(item.id, { notes: e.target.value })}
                      />
                    </label>
                  </div>
                ),
              }}
              locale={{
                emptyText: (
                  <TableEmpty
                    description={
                      openItems.length === 0
                        ? 'Every ordered unit has already been received.'
                        : filter === 'entered' && !query
                          ? 'No quantities entered yet.'
                          : 'No lines match this search.'
                    }
                  />
                ),
              }}
              columns={[
                {
                  title: '#',
                  key: 'number',
                  width: 52,
                  render: (_, item) => <span className={styles.lineNo}>{lineNumber.get(item.id)}</span>,
                },
                {
                  title: 'Line',
                  key: 'description',
                  render: (_, item) => {
                    const problem = isEntered(line(item.id)) ? lineProblem(outstandingOf(item), line(item.id)) : null;
                    return (
                      <div className={styles.lineCell}>
                        <span className={styles.lineName} title={item.description}>{item.description}</span>
                        {problem ? (
                          <span className={styles.problem}>{problem}</span>
                        ) : item.purpose ? (
                          <span className={styles.lineMeta} title={item.purpose}>{item.purpose}</span>
                        ) : null}
                      </div>
                    );
                  },
                },
                {
                  title: 'Ordered',
                  key: 'ordered',
                  width: 96,
                  align: 'right',
                  render: (_, item) => <span className={styles.qty}>{item.quantity} <small>{unit(item)}</small></span>,
                },
                {
                  title: 'Outstanding',
                  key: 'outstanding',
                  width: 112,
                  align: 'right',
                  render: (_, item) => <span className={styles.qtyStrong}>{outstandingOf(item)} <small>{unit(item)}</small></span>,
                },
                {
                  title: 'Accepted',
                  key: 'accepted',
                  width: 112,
                  render: (_, item) => {
                    const rejectOnly = REJECT_ONLY_DISCREPANCIES.has(line(item.id).discrepancy);
                    const over = line(item.id).accepted > outstandingOf(item);
                    return (
                      <Tooltip title={rejectOnly ? 'This deviation can only be rejected' : undefined}>
                        <InputNumber
                          size="small"
                          min={0}
                          precision={0}
                          disabled={rejectOnly}
                          status={over ? 'error' : undefined}
                          value={line(item.id).accepted}
                          onChange={(v) => update(item.id, { accepted: Number(v ?? 0) })}
                          aria-label={`Accepted, line ${lineNumber.get(item.id)}`}
                          style={{ width: '100%' }}
                        />
                      </Tooltip>
                    );
                  },
                },
                {
                  title: 'Rejected',
                  key: 'rejected',
                  width: 104,
                  render: (_, item) => (
                    <InputNumber
                      size="small"
                      min={0}
                      precision={0}
                      value={line(item.id).rejected}
                      onChange={(v) => update(item.id, { rejected: Number(v ?? 0) })}
                      aria-label={`Rejected, line ${lineNumber.get(item.id)}`}
                      style={{ width: '100%' }}
                    />
                  ),
                },
                {
                  title: 'Condition',
                  key: 'discrepancy',
                  width: 200,
                  render: (_, item) => (
                    <Select<ReceiptDiscrepancy>
                      size="small"
                      style={{ width: '100%' }}
                      popupMatchSelectWidth={false}
                      options={DISCREPANCY_OPTIONS}
                      value={line(item.id).discrepancy}
                      aria-label={`Condition, line ${lineNumber.get(item.id)}`}
                      onChange={(discrepancy) =>
                        update(item.id, REJECT_ONLY_DISCREPANCIES.has(discrepancy)
                          ? { discrepancy, rejected: line(item.id).rejected + line(item.id).accepted, accepted: 0 }
                          : { discrepancy })
                      }
                    />
                  ),
                },
                {
                  title: 'Details',
                  key: 'details',
                  width: 112,
                  render: (_, item) => {
                    const state = line(item.id);
                    const filled = [state.serials.length ? `${state.serials.length} S/N` : '', state.notes ? 'Note' : ''].filter(Boolean).join(' · ');
                    const isOpen = detailsOpen(item.id);
                    return (
                      <Button
                        size="small"
                        type="text"
                        icon={isOpen ? <DownOutlined /> : <RightOutlined />}
                        onClick={() => toggleDetails(item.id)}
                        disabled={isOpen && state.discrepancy !== 'none'}
                        aria-expanded={isOpen}
                        className={styles.detailsToggle}
                      >
                        {filled || 'Add'}
                      </Button>
                    );
                  },
                },
              ]}
            />
          </section>

          <section className={styles.section} aria-label="Proof of delivery">
            <div className={styles.sectionHead}>
              <h3 className={styles.sectionTitle}>Proof of delivery</h3>
              <Button size="small" icon={<PaperClipOutlined />} onClick={() => setUploadOpen(true)}>Attach document</Button>
            </div>
            <Typography.Paragraph type="secondary" className={styles.sectionNote}>
              Every goods receipt needs at least one: a delivery note, signed goods receipt, handover record, inspection report or photo.
            </Typography.Paragraph>
            {available.length === 0 ? (
              <InlineAlert variant="warning" title="No unassigned documents yet. Attach the delivery note or a photo of the delivery." />
            ) : (
              <Checkbox.Group value={selectedDocs} onChange={(ids) => setSelectedDocs(ids as number[])} className={styles.docs}>
                {available.map((doc) => (
                  <Checkbox key={doc.id} value={doc.id} className={styles.doc}>
                    <span className={styles.docType}>{doc.document_type_label}</span>
                    <span className={styles.docName}>{doc.original_filename}</span>
                    <code className={styles.docHash}>{shortHash(doc.sha256)}</code>
                  </Checkbox>
                ))}
              </Checkbox.Group>
            )}
          </section>

          <Form.Item name="notes" label="Notes" className={styles.notes}>
            <Input.TextArea rows={2} maxLength={2000} placeholder="Anything the next person should know about this delivery" />
          </Form.Item>
        </Form>
      </div>
      <UploadRequisitionDocumentModal
        open={uploadOpen}
        requisitionId={requisitionId}
        onClose={() => setUploadOpen(false)}
        onUploaded={(doc) => setSelectedDocs((ids) => [...ids, doc.id])}
      />
    </Modal>
  );
};
