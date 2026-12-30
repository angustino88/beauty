import { useEffect, useState, type FocusEvent } from 'react';
import { AutoComplete, ConfigProvider, Form, Input, Select } from '@/components/ui/controls';
import { Button } from '@/components/ui/button';
import {
  useLabsCitiesOptionsRetrieveQuery,
  useLabsCountriesOptionsRetrieveQuery,
} from '@/shared/api/generated/api';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { getApiErrorMessage, notify } from '@/shared/notifications';
import { TIMEZONES, countryCode, onlyTimezone, placeKey } from './countries';
import { parseCoordinates } from './siteFormat';
import { useSaveSiteMutation } from './sitesApi';
import type { Site, SiteValues } from './types';

interface FormValues {
  name: string;
  country?: string;
  code?: string;
  city?: string;
  address?: string;
  timezone?: string | null;
  position?: string;
}

interface SiteEditorProps {
  /** The building to change; null adds one. */
  site: Site | null;
  /** Every building, to take the time zone of a neighbour from. */
  sites: Site[];
  /** "latitude, longitude", also set by a click on the map. */
  position: string;
  onPosition: (text: string) => void;
  /** A city or country was entered while the building has no position yet. */
  onLookAt: (city: string, country: string) => void;
  onClose: (savedId?: number) => void;
}

/** Mount it with the site as key, so it starts from that site's values. */
export function SiteEditor({ site, sites, position, onPosition, onLookAt, onClose }: SiteEditorProps) {
  const [form] = Form.useForm<FormValues>();
  const [save, { isLoading }] = useSaveSiteMutation();
  // What the form started from; the site itself is refreshed while the form is open.
  const [initial] = useState(() => ({
    name: site?.name ?? '',
    country: site?.country?.name ?? '',
    city: site?.city?.name ?? '',
    address: site?.address ?? '',
    timezone: site?.timezone ?? undefined,
    position,
  }));

  const country = (Form.useWatch('country', form) ?? initial.country).trim();
  const city = (Form.useWatch('city', form) ?? initial.city).trim();
  const countries = useLabsCountriesOptionsRetrieveQuery({ q: useDebouncedValue(country, 250) || undefined });
  const same = (name: string) => (row: { name: string }) => placeKey(row.name) === placeKey(name);
  const knownCountry = countries.currentData?.data.find(same(country));
  const cityQuery = useDebouncedValue(city, 250);
  const cities = useLabsCitiesOptionsRetrieveQuery(
    { countryId: knownCountry?.id, q: cityQuery || undefined },
    { skip: !knownCountry },
  );
  const isNewCountry = !!country && !!countries.currentData && !knownCountry;
  const isNewCity =
    !!city && cityQuery === city && (isNewCountry || (!!cities.currentData && !cities.currentData.data.some(same(city))));
  const needsCode = isNewCountry && !countryCode(country);

  useEffect(() => form.setFieldsValue({ position }), [form, position]);

  /** Runs when a place is picked or left, not at every letter: the map would jump about while someone types. */
  const placeEntered = (picked: Partial<FormValues> = {}) => {
    const values = { ...form.getFieldsValue(), ...picked };
    const [land, town] = [values.country?.trim() ?? '', values.city?.trim() ?? ''];
    if (land && !values.timezone) {
      const neighbour = sites.find((row) => row.timezone && row.country && placeKey(row.country.name) === placeKey(land)
        && placeKey(row.city?.name ?? '') === placeKey(town));
      form.setFieldsValue({ timezone: neighbour?.timezone ?? onlyTimezone(land) ?? undefined });
    }
    if ((land || town) && !position.trim()) onLookAt(town, land);
  };

  const submit = async (values: FormValues) => {
    const [name, land, town] = [values.name.trim(), values.country?.trim() ?? '', values.city?.trim() ?? ''];
    const address = values.address?.trim() ?? '';
    const all: SiteValues = {
      name,
      place: { country: land, city: town, countryCode: countryCode(land) ?? values.code?.trim().toUpperCase() ?? null },
      address,
      timezone: values.timezone || null,
      coordinates: parseCoordinates(position),
    };
    // Only what was changed here, so a colleague's edit of another field meanwhile is kept.
    const changed: Partial<SiteValues> = {
      ...(name !== initial.name && { name }),
      ...((land !== initial.country || town !== initial.city) && { place: all.place }),
      ...(address !== initial.address && { address }),
      ...((values.timezone || undefined) !== initial.timezone && { timezone: all.timezone }),
      ...(position.trim() !== initial.position && { coordinates: all.coordinates }),
    };
    if (site && !Object.keys(changed).length) {
      onClose();
      return;
    }
    try {
      const id = await save({ id: site?.id ?? null, values: site ? changed : all }).unwrap();
      notify.success(site ? `${name} saved` : `${name} added`);
      onClose(id);
    } catch (error: unknown) {
      notify.error(site ? 'Unable to save the building' : 'Unable to add the building', {
        description: getApiErrorMessage(error, 'Check the values and try again.'),
      });
    }
  };

  const options = (rows?: { name: string }[]) => (rows ?? []).map((row) => ({ value: row.name, label: row.name }));
  const placeField = {
    notFoundContent: null,
    filterOption: false,
    // Leaving for the map is a click on it, which must not move under the pointer.
    onBlur: (event: FocusEvent) => { if (event.relatedTarget) placeEntered(); },
  };
  return (
    <ConfigProvider getPopupContainer={(field) => field?.closest<HTMLElement>('.site-editor') ?? document.body}>
      <div className="site-panel-head">
        <h2>{site ? `Edit ${site.name}` : 'Add building'}</h2>
      </div>
      <Form<FormValues>
        form={form} layout="vertical" initialValues={initial} onFinish={submit} className="site-editor"
        onValuesChange={(change) => { if (change.position !== undefined) onPosition(change.position); }}
      >
        <Form.Item name="name" label="Name" rules={[{ required: true, whitespace: true, message: 'Enter a name.' }]}>
          <Input maxLength={100} autoComplete="off" />
        </Form.Item>
        <Form.Item
          name="country" label="Country"
          extra={isNewCountry && !needsCode ? 'New country, added when you save.' : undefined}
          rules={[{ required: true, whitespace: true, message: 'Enter a country.' }, { max: 100, message: 'Use at most 100 characters.' }]}
        >
          <AutoComplete
            {...placeField} options={options(countries.currentData?.data)} placeholder="Vietnam"
            onSelect={(value: string) => placeEntered({ country: value })}
          />
        </Form.Item>
        {needsCode && (
          <Form.Item
            name="code" label="Country code" extra="New country, added when you save."
            rules={[{ required: true, pattern: /^\s*[a-z]{2,3}\s*$/i, message: 'Enter the short code, such as VN.' }]}
          >
            <Input maxLength={10} autoComplete="off" placeholder="VN" />
          </Form.Item>
        )}
        <Form.Item
          name="city" label="City"
          extra={isNewCity ? 'New city, added when you save.' : undefined}
          rules={[{ required: true, whitespace: true, message: 'Enter a city.' }, { max: 100, message: 'Use at most 100 characters.' }]}
        >
          <AutoComplete
            {...placeField} options={knownCountry ? options(cities.currentData?.data) : []} placeholder="Ho Chi Minh City"
            onSelect={(value: string) => placeEntered({ city: value })}
          />
        </Form.Item>
        <Form.Item name="address" label="Address">
          <Input maxLength={255} autoComplete="off" />
        </Form.Item>
        <Form.Item
          name="position" label="Latitude, longitude"
          extra="Click the map, or paste both numbers from any map app for the exact spot. Empty = not on the map."
          rules={[{
            validator: (_rule: unknown, value?: string) =>
              !value?.trim() || parseCoordinates(value)
                ? Promise.resolve()
                : Promise.reject(new Error('Enter two numbers such as 10.7769, 106.7009.')),
          }]}
        >
          <Input placeholder="10.7769, 106.7009" autoComplete="off" />
        </Form.Item>
        <Form.Item name="timezone" label="Time zone" extra="Shows the local time at the building.">
          <Select allowClear showSearch options={TIMEZONES} optionFilterProp="label" placeholder="Select a time zone" />
        </Form.Item>
        <div className="site-editor-actions">
          <Button variant="outline" disabled={isLoading} onClick={() => onClose()}>Cancel</Button>
          <Button type="submit" disabled={isLoading}>{site ? 'Save' : 'Add building'}</Button>
        </div>
      </Form>
    </ConfigProvider>
  );
}

