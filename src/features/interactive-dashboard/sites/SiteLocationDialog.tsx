import { useState } from 'react';
import { Form, Input, Select } from '@/components/ui/controls';
import { FormDialog } from '@/components/ui/form-dialog';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import { formatCoordinates, parseCoordinates } from './siteFormat';
import { useUpdateSiteLocationMutation } from './sitesApi';
import type { Site, SiteLocationUpdate } from './types';

interface FormValues {
  position?: string;
  timezone?: string | null;
  address?: string;
}

/** Chromium lists some zones under names the time zone database gave up; nobody would look for those. */
const CURRENT_NAMES: Record<string, string> = {
  'Asia/Calcutta': 'Asia/Kolkata',
  'Asia/Katmandu': 'Asia/Kathmandu',
  'Asia/Rangoon': 'Asia/Yangon',
  'Asia/Saigon': 'Asia/Ho_Chi_Minh',
  'Europe/Kiev': 'Europe/Kyiv',
};

/** The browser's own list lacks UTC, which the backend accepts. */
const TIMEZONES = ['UTC', ...Intl.supportedValuesOf('timeZone').filter((name) => name.includes('/'))]
  .map((name) => CURRENT_NAMES[name] ?? name)
  .map((value) => ({ value, label: value.replaceAll('_', ' ') }));

/** Mount it with the site as key, so it starts from that site's values. */
export function SiteLocationDialog({ site, onClose }: { site: Site; onClose: () => void }) {
  const [form] = Form.useForm<FormValues>();
  const [save, { isLoading }] = useUpdateSiteLocationMutation();

  // What the form started from; the site itself is refreshed while the dialog is open.
  const [initial] = useState<FormValues>({
    position: formatCoordinates(site.coordinates),
    timezone: site.timezone ?? undefined,
    address: site.address,
  });

  const submit = async (values: FormValues) => {
    // Only what was changed here, so a colleague's edit of another field meanwhile is kept.
    const body: Partial<SiteLocationUpdate> = {};
    if ((values.position ?? '') !== initial.position) body.coordinates = parseCoordinates(values.position ?? '');
    if ((values.timezone || undefined) !== initial.timezone) body.timezone = values.timezone || null;
    if ((values.address ?? '') !== initial.address) body.address = values.address?.trim() ?? '';
    if (!Object.keys(body).length) {
      onClose();
      return;
    }
    try {
      await save({ id: site.id, body }).unwrap();
    } catch (error: unknown) {
      notify.error('Unable to save the location', {
        description: getApiErrorMessage(error, 'Check the values and try again.'),
      });
      return;
    }
    notify.success(`Location of ${site.name} saved`);
    onClose();
  };

  return (
    <FormDialog
      open
      narrow
      title={`Location of ${site.name}`}
      description="Where the building stands on the site map."
      submitLabel="Save location"
      busy={isLoading}
      onSubmit={() => form.submit()}
      onCancel={onClose}
    >
      <Form<FormValues>
        form={form}
        layout="vertical"
        initialValues={initial}
        onFinish={submit}
      >
        <Form.Item
          name="position"
          label="Latitude, longitude"
          extra="Copy both numbers from any map app. Leave empty to take the building off the map."
          rules={[{
            validator: (_rule: unknown, value?: string) =>
              !value?.trim() || parseCoordinates(value)
                ? Promise.resolve()
                : Promise.reject(new Error('Enter two numbers such as 10.7769, 106.7009.')),
          }]}
        >
          <Input placeholder="10.7769, 106.7009" autoComplete="off" />
        </Form.Item>
        <Form.Item name="timezone" label="Time zone" extra="Shows the local time at the site.">
          <Select allowClear showSearch options={TIMEZONES} optionFilterProp="label" placeholder="Select a time zone" />
        </Form.Item>
        <Form.Item name="address" label="Address">
          <Input maxLength={255} />
        </Form.Item>
      </Form>
    </FormDialog>
  );
}
