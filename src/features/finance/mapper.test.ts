import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mapFinancialReport,
  mapFinancialReportItem,
  reportQuery,
  mapFinanceSummary,
  mapFinanceMonthlyTrends,
  mapFinanceExpenseTypeBreakdown,
  toMonthBounds,
  toReportDateBounds,
} from './mapper.ts';

test('mapFinancialReport normalizes summary, breakdowns, and ledger items', () => {
  const eur = (amount: string) => ({ amount, currency: 'EUR' });
  const payload = {
    data: {
      currency: 'EUR',
      summary: {
        budgeted: eur('25000.00'),
        paid: eur('18500.00'),
        pending: eur('6500.00'),
        refunded: eur('200.00'),
        expense_count: 14,
        payment_count: 22,
      },
      by_expense_type: [
        {
          expense_type: { value: 'rent', label: 'Rent' },
          count: 2,
          cost: eur('12000.00'),
          paid: eur('10000.00'),
          pending: eur('2000.00'),
        },
      ],
      by_room: [
        {
          room: { id: 1, name: 'Cleanroom 101' },
          count: 5,
          cost: eur('15000.00'),
          paid: eur('12000.00'),
          pending: eur('3000.00'),
        },
      ],
      by_status: [
        { status: { value: 'paid', label: 'Paid' }, count: 10, cost: eur('18500.00') },
        { status: { value: 'pending', label: 'Pending' }, count: 4, cost: eur('6500.00') },
      ],
      by_billing_period: [
        { billing_period: { value: 'monthly', label: 'Monthly' }, count: 8, cost: eur('20000.00'), paid: eur('15000.00') },
      ],
    },
  };

  const report = mapFinancialReport(payload);

  assert.equal(report.currency, 'EUR');
  assert.equal(report.summary.total_budgeted, 25000);
  assert.equal(report.summary.total_paid, 18500);
  assert.equal(report.summary.total_pending, 6500);
  assert.equal(report.summary.expense_count, 14);

  assert.equal(report.by_expense_type.length, 1);
  assert.equal(report.by_expense_type[0].expense_type, 'rent');
  assert.equal(report.by_expense_type[0].expense_type_label, 'Rent / Lease');

  assert.equal(report.by_room.length, 1);
  assert.equal(report.by_room[0].room_name, 'Cleanroom 101');

  // The rows are their own paged list.
  assert.equal(report.items.length, 0);
});

test('mapFinancialReportItem reads a row and its {id, name, type} resource', () => {
  const eur = (amount: string) => ({ amount, currency: 'EUR' });
  const item = mapFinancialReportItem(
    {
      id: 10,
      name: 'Cleanroom Rent',
      expense_type: { value: 'rent', label: 'Rent' },
      cost: eur('6000.00'),
      paid: eur('5000.00'),
      pending: eur('1000.00'),
      payment_status: { value: 'partially_paid', label: 'Partially paid' },
      billing_period: { value: 'monthly', label: 'Monthly' },
      supplier: null,
      start_date: '2026-01-01',
      end_date: null,
      resource: { id: 1, name: 'Cleanroom 101', type: 'room' },
      room: { id: 1, name: 'Cleanroom 101' },
    },
    'EUR',
  );
  assert.equal(item.payment_status, 'partially_paid');
  assert.equal(item.paid_amount, 5000);
  assert.equal(item.resource_kind, 'room');
  assert.equal(item.resource_kind_label, 'Room');
  assert.equal(item.room_name, 'Cleanroom 101');
  assert.equal(item.supplier, undefined);
});

test('reportQuery leaves out blank filters and sends the half-open start date window', () => {
  assert.deepEqual(
    reportQuery(
      { currency: 'EUR', expense_type: '', ...toReportDateBounds('2026-01-01', '2026-01-31'), room_id: 3 },
      true,
    ),
    { currency: 'EUR', room_id: 3, start_date_gte: '2026-01-01', start_date_lt: '2026-02-01' },
  );
  assert.deepEqual(reportQuery({ currency: '', room_id: 3 }, false), {});
});

test('mapFinanceSummary maps combined and source totals', () => {
  const money = (amount: string) => ({ amount, currency: 'USD' });
  const payload = {
    currency: 'USD',
    start_month: '2026-01',
    end_month: '2026-06',
    combined: {
      payments: money('54000.00'),
      refunds: money('-1200.00'),
      net: money('52800.00'),
      transaction_count: 35,
    },
    sources: {
      expense: {
        payments: money('30000.00'),
        refunds: money('-200.00'),
        net: money('29800.00'),
        transaction_count: 20,
      },
      procurement: {
        payments: money('24000.00'),
        refunds: money('-1000.00'),
        net: money('23000.00'),
        transaction_count: 15,
      },
    },
  };

  const summary = mapFinanceSummary(payload);

  assert.equal(summary.currency, 'USD');
  assert.equal(summary.combined.net, 52800);
  assert.equal(summary.combined.refunds, -1200);
  assert.equal(summary.sources.expense.payments, 30000);
  assert.equal(summary.sources.procurement.net, 23000);
});

test('mapFinanceMonthlyTrends parses monthly series', () => {
  const money = (amount: string) => ({ amount, currency: 'EUR' });
  const payload = {
    currency: 'EUR',
    months: [
      {
        month: '2026-01',
        combined: { payments: money('10000.00'), refunds: money('-11000.00'), net: money('-1000.00'), transaction_count: 5 },
        sources: {
          expense: { payments: money('6000.00'), refunds: money('0.00'), net: money('6000.00'), transaction_count: 3 },
          procurement: { payments: money('4000.00'), refunds: money('-11000.00'), net: money('-7000.00'), transaction_count: 2 },
        },
      },
    ],
  };

  const trends = mapFinanceMonthlyTrends(payload);
  assert.equal(trends.months.length, 1);
  assert.equal(trends.months[0].month, '2026-01');
  assert.equal(trends.months[0].sources.expense.net, 6000);
  assert.equal(trends.months[0].combined.net, -1000);
});

test('mapFinanceExpenseTypeBreakdown maps categories and sources', () => {
  const money = (amount: string) => ({ amount, currency: 'EUR' });
  const payload = {
    currency: 'EUR',
    items: [
      {
        expense_type: 'maintenance',
        source: 'expense',
        payments: money('4500.00'),
        refunds: money('-500.00'),
        net: money('4000.00'),
        transaction_count: 4,
      },
    ],
  };

  const breakdown = mapFinanceExpenseTypeBreakdown(payload);
  assert.equal(breakdown.items.length, 1);
  assert.equal(breakdown.items[0].expense_type_label, 'Maintenance');
  assert.equal(breakdown.items[0].source, 'expense');
  assert.equal(breakdown.items[0].net, 4000);
  assert.equal(breakdown.items[0].refunds, -500);
});

test('toReportDateBounds sends the day after the last picked day as the exclusive end', () => {
  assert.deepEqual(toReportDateBounds('2026-01-01', '2026-01-31'), {
    start_date_gte: '2026-01-01',
    start_date_lt: '2026-02-01',
  });
  assert.deepEqual(toReportDateBounds('2026-05-04', '2026-05-04'), {
    start_date_gte: '2026-05-04',
    start_date_lt: '2026-05-05',
  });
});

test('toMonthBounds sends the month after the last picked month as the exclusive end', () => {
  assert.deepEqual(toMonthBounds('2026-01', '2026-03'), { month_gte: '2026-01', month_lt: '2026-04' });
  assert.deepEqual(toMonthBounds('2026-07', '2026-12'), { month_gte: '2026-07', month_lt: '2027-01' });
});
