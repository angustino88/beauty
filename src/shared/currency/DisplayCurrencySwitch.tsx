import React from 'react';
import { formatDate } from '@/shared/utils/formatDate';
import { Select, Tooltip } from '@/components/ui/controls';
import { useGetCurrenciesQuery } from './currencyApi';
import { useDisplayCurrency } from './displayCurrency';
import { currencyLabel } from './useCurrencies';

const ORIGINAL = '__original__';

/**
 * Lets the user view amounts in one currency (converted with the reference exchange rates, marked ≈) or in each
 * record's own currency. The choice is remembered in this browser and shared by every page that shows money.
 */
export const DisplayCurrencySwitch: React.FC<{ style?: React.CSSProperties }> = ({ style }) => {
  const [displayCurrency, setDisplayCurrency] = useDisplayCurrency();
  const { data: currencies = [] } = useGetCurrenciesQuery({ includeInactive: true });
  const convertible = currencies.filter((c) => c.exchange_rate !== null);
  const updated = convertible
    .map((c) => c.rate_updated_at)
    .filter((at): at is string => Boolean(at))
    .sort()
    .at(-1);
  const value = displayCurrency && convertible.some((c) => c.code === displayCurrency) ? displayCurrency : ORIGINAL;

  return (
    <Tooltip
      title={
        convertible.length > 1
          ? `Approximate, for viewing only; stored amounts are unchanged. Rates by Exchange Rate API${updated ? `, updated ${formatDate(updated)}` : ''}.`
          : 'No exchange rates yet; amounts are shown in their own currency.'
      }
    >
      <Select
        aria-label="Show amounts in"
        size="middle"
        value={value}
        onChange={(next: string) => setDisplayCurrency(next === ORIGINAL ? null : next)}
        options={[
          { label: 'Original currency', value: ORIGINAL },
          ...convertible.map((c) => ({ label: `Show in ${currencyLabel(c)}`, value: c.code })),
        ]}
        disabled={convertible.length < 2}
        style={{ minWidth: 170, ...style }}
        popupMatchSelectWidth={false}
      />
    </Tooltip>
  );
};
