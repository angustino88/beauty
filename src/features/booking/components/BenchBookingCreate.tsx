import { CalendarOutlined } from '@/shared/icons';
import { Form, Modal, Typography, type ModalProps } from '@/components/ui/controls';
import dayjs, { Dayjs } from 'dayjs';
import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  extractBookingErrorMessage,
  processBookingBody,
  roundUpToNearest5Minutes,
} from '@/shared/utils/booking';
import { confirmAction, notify } from '@/shared/notifications';
import type { IBenchBookingFormValues } from '../types';
import type { BenchBookingCreateRequest } from '../mapper';
import { BookingForm } from './BookingForm';
import { useSlotAlert } from '../slot-alerts/useSlotAlert';
import { useCreateBenchBookingMutation, useGetBookingBenchChoicesQuery } from '../api';
import { RepeatFields } from '../scheduling/RepeatFields';
import {
  DEFAULT_REPEAT,
  buildSeriesRule,
  describeLimits,
  describeRepeat,
  isBookingLimitError,
  isoWeekday,
  localDate,
  repeatProblem,
  type RepeatValues,
} from '../scheduling/scheduling';
import {
  useCheckBookingSeriesMutation,
  useCreateBookingSeriesMutation,
  useGetBookingLimitsQuery,
} from '../scheduling/schedulingApi';
import styles from './BookingModal.module.css';

export type CustomModalProps = {
  modalProps?: ModalProps;
  closeModal?: (selectedBench: number) => void;
  timeInterval?: {
    benchId?: number;
    starts_at?: Dayjs;
    ends_at?: Dayjs;
  };
  refetchBooking?: () => void;
};

export const BenchBookingCreate: React.FC<CustomModalProps> = ({
  modalProps,
  closeModal,
  timeInterval,
  refetchBooking,
}) => {
  const [formInstance] = Form.useForm<IBenchBookingFormValues>();
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState(false);
  const { createAlert } = useSlotAlert();

  // Same query (and cache entry) as the form's bench select.
  const { data: benchChoices } = useGetBookingBenchChoicesQuery({ includeId: null, hasComputing: true });
  const [createBooking] = useCreateBenchBookingMutation();
  const [checkSeries] = useCheckBookingSeriesMutation();
  const [createSeries] = useCreateBookingSeriesMutation();
  const [repeat, setRepeat] = useState<RepeatValues>(DEFAULT_REPEAT);
  const { data: limits } = useGetBookingLimitsQuery();
  const limitsText = describeLimits(limits);
  const watchedStart = Form.useWatch('starts_at', formInstance);
  const watchedEnd = Form.useWatch('ends_at', formInstance);
  const firstStart = watchedStart ? dayjs(watchedStart as string | Dayjs).toDate() : new Date();
  const firstEnd = watchedEnd ? dayjs(watchedEnd as string | Dayjs).toDate() : firstStart;

  useEffect(() => {
    const now = dayjs();
    const from = timeInterval?.starts_at;
    const to = timeInterval?.ends_at;
    const resolvedFrom = from && from.isAfter(now) ? from : now;
    const resolvedTo = to && to.isAfter(now) ? to : roundUpToNearest5Minutes(now.add(30, 'minutes'));

    formInstance.setFieldsValue({
      starts_at: resolvedFrom,
      ends_at: resolvedTo,
    });
  }, [formInstance, timeInterval]);

  useEffect(() => {
    const rawIds = searchParams.get('bench_ids');
    const res = rawIds?.split(',') || [];
    const targetId = timeInterval?.benchId ?? parseInt(res[0], 10);
    if (!Number.isNaN(targetId) && benchChoices?.some((bench) => bench.id === targetId)) {
      formInstance.setFieldValue('bench_id', targetId);
    }
  }, [benchChoices, searchParams, formInstance, timeInterval?.benchId]);

  const handleOnFinish = async (values: IBenchBookingFormValues) => {
    try {
      const startsAt = dayjs(values.starts_at as string | Dayjs);
      const endsAt = dayjs(values.ends_at as string | Dayjs);
      const durationInHours = endsAt.startOf('minute').diff(startsAt.startOf('minute'), 'hours', true);
      const requiresApproval = durationInHours > 4;

      if (repeat.enabled) {
        await submitSeries(values, startsAt.toDate(), endsAt.toDate(), requiresApproval);
        return;
      }

      const doCreate = async () => {
        try {
          const body = processBookingBody(values as Record<string, unknown>);
          const response = await createBooking(body as BenchBookingCreateRequest).unwrap();
          const successTitle = requiresApproval
            ? 'Booking submitted for approval'
            : 'Booking created';

          if (!response.booking_code) {
            notify.success(successTitle);
          } else {
            let copied = false;
            try {
              if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(response.booking_code);
                copied = true;
              }
            } catch {
              copied = false;
            }

            notify.success(successTitle, {
              code: response.booking_code,
              description: copied
                ? 'Booking code copied to clipboard.'
                : 'Save this booking code for your session.',
              duration: 5000,
            });
          }
          closeModal?.(response.bench?.id ?? 0);
          refetchBooking?.();
        } catch (error: unknown) {
          const description = extractBookingErrorMessage(error, 'Please review your booking details and try again.');
          if ((error as { status?: number })?.status === 409 && values.bench_id && !isBookingLimitError(error)) {
            // The bench is taken for that time: offer an alert for when it frees up.
            confirmAction({
              title: 'This time is already booked',
              description: `${description} We can notify you if this time becomes free.`,
              confirmText: 'Notify me',
              cancelText: 'Not now',
              onConfirm: async () => {
                if (values.bench_id && (await createAlert({ benchId: values.bench_id, startsAt, endsAt }))) {
                  closeModal?.(values.bench_id);
                }
              },
            });
          } else {
            notify.error('Unable to create booking', { description });
          }
        }
      };

      if (requiresApproval) {
        confirmAction({
          title: 'Coordinator approval required',
          description: `This booking spans ${durationInHours.toFixed(1)} hours, which exceeds the 4-hour standard limit. Submit it for coordinator approval?`,
          confirmText: 'Submit for approval',
          cancelText: 'Cancel',
          variant: 'warning',
          onConfirm: async () => {
            await doCreate();
          },
        });
      } else {
        await doCreate();
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  /** P2.1: check every date first, then book all of them, or only the free ones after asking. */
  const submitSeries = async (values: IBenchBookingFormValues, startsAt: Date, endsAt: Date, needsApproval: boolean) => {
    const problem = repeatProblem(startsAt, endsAt, repeat);
    if (problem) {
      notify.error('Check the repeat settings', { description: problem });
      return;
    }
    const rule = buildSeriesRule({
      benchId: Number(values.bench_id),
      projectId: Number(values.project_id),
      reason: (values.reason || '').trim(),
      startsAt,
      endsAt,
      repeat,
    });
    try {
      const check = await checkSeries(rule).unwrap();
      const free = check.occurrences.filter((o) => o.isBookable);
      const busy = check.occurrences.filter((o) => !o.isBookable);
      if (!free.length) {
        notify.error('None of these dates can be booked', { description: busy[0]?.problem ?? undefined });
        return;
      }
      const idempotencyKey = crypto.randomUUID();
      const create = async () => {
        try {
          const series = await createSeries({
            body: { ...rule, skip_unavailable: !check.canBookAll },
            idempotencyKey,
          }).unwrap();
          const count = series.occurrenceIds.length;
          notify.success(`${count} booking${count === 1 ? '' : 's'} created`, {
            description: series.skipped.length
              ? `${series.skipped.length} date${series.skipped.length === 1 ? ' was' : 's were'} not free and left out.`
              : 'Each date has its own booking code in My bookings.',
          });
          closeModal?.(Number(values.bench_id));
          refetchBooking?.();
        } catch (error: unknown) {
          notify.error('Unable to create the repeating booking', {
            description: extractBookingErrorMessage(error, 'Check the dates again and retry.'),
          });
        }
      };
      const summary = describeRepeat(repeat, isoWeekday(startsAt));
      const approval = needsApproval ? ' Each booking is longer than 4 hours and waits for coordinator approval.' : '';
      const busyList = busy
        .slice(0, 5)
        .map((o) => `${localDate(new Date(o.startsAt))}: ${o.problem ?? 'not free'}`)
        .join('; ');
      confirmAction({
        title: check.canBookAll ? `Create ${free.length} bookings?` : `${free.length} of ${check.occurrences.length} dates are free`,
        description: check.canBookAll
          ? `${summary}.${approval}`
          : `Not free: ${busyList}${busy.length > 5 ? ` and ${busy.length - 5} more` : ''}. Book the free dates only?${approval}`,
        confirmText: check.canBookAll ? 'Create bookings' : 'Book free dates',
        cancelText: 'Cancel',
        variant: check.canBookAll && !needsApproval ? 'default' : 'warning',
        onConfirm: create,
      });
    } catch (error: unknown) {
      notify.error('Unable to check the dates', {
        description: extractBookingErrorMessage(error, 'Please review the booking details and try again.'),
      });
    }
  };

  const handleOk = async () => {
    try {
      setLoading(true);
      await formInstance.validateFields();
      formInstance.submit();
    } catch {
      setLoading(false);
    }
  };

  return (
    <Modal
      {...modalProps}
      className={styles.bookingModal}
      title={
        <div className={styles.modalTitle}>
          <CalendarOutlined />
          <div>Create Booking</div>
        </div>
      }
      destroyOnHidden={true}
      mask={{ closable: true }}
      onOk={handleOk}
      confirmLoading={loading}
      okText={repeat.enabled ? 'Check dates' : 'Create Booking'}
      cancelText="Cancel"
      width={640}
      style={{ top: 24 }}
    >
      <BookingForm form={formInstance} formProps={{ onFinish: handleOnFinish }} />
      <RepeatFields
        value={repeat}
        onChange={setRepeat}
        firstDay={isoWeekday(firstStart)}
        firstDate={localDate(firstStart)}
        problem={repeatProblem(firstStart, firstEnd, repeat)}
      />
      {limitsText && (
        <Typography.Paragraph type="secondary" style={{ marginTop: 12, marginBottom: 0 }}>
          {limitsText}
        </Typography.Paragraph>
      )}
    </Modal>
  );
};

export default BenchBookingCreate;
