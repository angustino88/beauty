import type { IRequisitionItem } from './types';

/** Prices typed in the revise dialog, by line id; lines that were not touched are not in it. */
export type PriceEdits = Readonly<Record<number, number | null>>;

/** The lines whose price really changed, as the API takes them. A cleared price means "not known" (0.00). */
export function changedPrices(items: readonly IRequisitionItem[], edits: PriceEdits): { item_id: number; unit_price: string }[] {
  return items.flatMap((item) => {
    if (!(item.id in edits)) return [];
    const unitPrice = Number(edits[item.id] ?? 0).toFixed(2);
    return unitPrice === Number(item.unit_price).toFixed(2) ? [] : [{ item_id: item.id, unit_price: unitPrice }];
  });
}
