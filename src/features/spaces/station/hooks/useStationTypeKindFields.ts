import { skipToken } from "@reduxjs/toolkit/query";
import type { FieldConfig } from "@/features/lab-equipment/shared";
import {
  useGetStationTypeKindQuery,
  useUpdateStationTypeKindMutation,
  type StationKindValue,
} from "@/shared/api/stationTypeKindApi";

/** The five kinds the software understands; each turns on different behavior (rack units, storage, benches). */
export const STATION_KIND_OPTIONS: { value: StationKindValue; label: string }[] = [
  { value: "rack", label: "Rack" },
  { value: "table", label: "Table / workbench" },
  { value: "cabinet", label: "Cabinet" },
  { value: "shelf", label: "Shelving" },
  { value: "generic", label: "Other / unspecified" },
];

// One line, so the field lines up with Station Type beside it (a taller help text leaves a gap in the grid).
const KIND_HELP = "Set on the station type: applies to all its stations.";

/**
 * Kind and rack height of the station type chosen in the station form. They are saved on the type
 * (`PATCH /station-types/{id}`) before the station, so a new rack height reaches the station at once.
 */
export function useStationTypeKindFields(typeId: number | null) {
  const { currentData: type, isFetching } = useGetStationTypeKindQuery(typeId ?? skipToken, {
    refetchOnMountOrArgChange: true,
  });
  const [update] = useUpdateStationTypeKindMutation();
  const loaded = type && type.id === typeId ? type : undefined;

  const fields: FieldConfig[] = [
    {
      name: "type_kind", section: "Classification", label: "Kind", type: "select", essential: true, dependsOn: ["type_id"],
      options: STATION_KIND_OPTIONS, loading: isFetching, help: KIND_HELP,
      placeholder: typeId == null ? "Select a station type first" : undefined,
    },
    {
      name: "type_rack_units", section: "Classification", label: "Rack units (U)", type: "number", essential: true,
      dependsOn: ["type_id"],
      help: "Rack kind only, e.g. 42.",
    },
  ];

  /** Values for the form's initial record: follow the chosen type until the user edits them. */
  const initialValues = {
    type_kind: loaded?.kind.value,
    type_rack_units: loaded?.default_rack_units ?? undefined,
  };

  /** Save the kind and height on the type when they changed; call before saving the station. */
  async function save(values: Record<string, unknown>) {
    if (!loaded || Number(values.type_id) !== loaded.id) return;
    const kind = (values.type_kind as StationKindValue | undefined) ?? loaded.kind.value;
    const raw = values.type_rack_units;
    const units = kind === "rack" && raw != null && raw !== "" ? Number(raw) : null;
    if (kind === loaded.kind.value && units === loaded.default_rack_units) return;
    await update({ typeId: loaded.id, kind, default_rack_units: units }).unwrap();
  }

  return { fields, initialValues, save };
}
