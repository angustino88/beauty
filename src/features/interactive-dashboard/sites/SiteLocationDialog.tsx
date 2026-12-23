import { Form, Input, Select } from '@/components/ui/controls';
import { FormDialog } from '@/components/ui/form-dialog';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import { formatCoordinates, parseCoordinates } from './siteFormat';
import { useUpdateSiteLocationMutation } from './sitesApi';
import type { Site } from './types';

interface FormValues {
  position?: string;
  timezone?: string | null;
  address?: string;
}

/** The browser's own list lacks UTC, which the backend accepts. */
const TIMEZONES = ['UTC', ...Intl.supportedValuesOf('timeZone').filter((name) => name.includes('/'))]
  .map((value) => ({ value, label: value.replaceAll('_', ' ') }));

/** Mount it with the site as key, so it starts from that site's values. */
export function SiteLocationDialog({ site, onClose }: { site: Site; onClose: () => void }) {
  const [form] = Form.useForm<FormValues>();
  const [save, { isLoading }] = useUpdateSiteLocationMutation();

  const submit = async (values: FormValues) => {
    try {
      await save({
        id: site.id,
        body: {
          coordinates: parseCoordinates(values.position ?? ''),
          timezone: values.timezone || null,
          address: values.address?.trim() ?? '',
        },
      }).unwrap();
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
        initialValues={{
          position: formatCoordinates(site.coordinates),
          timezone: site.timezone ?? undefined,
          address: site.address,
        }}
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
