import type { IStation } from '@/features/spaces/station/types';
import { getStationStatus, type StationStatus } from '../config/stationThresholds.ts';
import { stationVisual } from './stationVisual.ts';
import type { StationData, NotificationCounts } from '../types';
import type { IDashboardStationInfo } from '../../spaces/room/types';

export function toRoomSlug(name: string): string {
    return name.toLowerCase().trim().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
}

export function metricStatus(
    value: number | null,
    thresholds: { warning: number; critical: number },
): StationStatus {
    if (value == null) return 'unknown';
    if (value > thresholds.critical) return 'critical';
    if (value > thresholds.warning) return 'warning';
    return 'ok';
}

export function toStationData(
    station: IStation,
    position: [number, number, number] | null,
    slotCode: string | null,
    { trueScale = false, info, slotRotation }: {
        trueScale?: boolean;
        info?: IDashboardStationInfo;
        slotRotation?: number;
    } = {},
): StationData {
    const type = info?.type === undefined ? station.type : info.type;
    const geometry = { ...(info?.layout ?? station), type };
    const visual = stationVisual(geometry, { trueScale });
    const temperature = station.temperature ?? null;
    const humidity = station.humidity ?? null;
    const powerUsage = station.power_usage ?? null;
    return {
        ...visual,
        // The station field defaults to 0, so the measured slot supplies yaw unless a nonzero override exists.
        rotation: geometry.orientation_degrees ? visual.rotation : slotRotation ?? visual.rotation,
        stationTypeId: type?.id ?? null,
        benchCount: station.active_bench_count ?? station.bench_count ?? null,
        benchCapacity: station.bench_capacity ?? null,
        id: station.id,
        name: station.name,
        temperature,
        humidity,
        powerUsage,
        status: getStationStatus(temperature, powerUsage, humidity),
        position,
        slotCode,
        manufacturer: station.rack_manufacturer?.manufacturer_name ?? null,
        model: station.rack_model?.model_name ?? null,
    };
}

/**
 * Adds what the room mapping knows about a station: live conditions (which replace the station's own
 * fields and re-derive its status), capacity, and rack contents.
 */
export function withStationInfo(
    station: StationData,
    info: IDashboardStationInfo | undefined,
): StationData {
    if (!info) return station;
    const live = info.conditions;
    const temperature = live?.temperature_c ?? station.temperature;
    const humidity = live?.humidity_percent ?? station.humidity;
    const powerUsage = live?.power_w != null ? live.power_w / 1000 : station.powerUsage;
    return {
        ...station,
        temperature,
        humidity,
        powerUsage,
        status: getStationStatus(temperature, powerUsage, humidity),
        capacity: info.capacity,
        rackItems: info.rack ?? [],
        conditionsAt: live?.observed_at ?? null,
        sensorCount: live?.channel_count ?? 0,
    };
}

export function deriveNotifications(stations: StationData[]): NotificationCounts {
    const counts: NotificationCounts = { ok: 0, warning: 0, critical: 0, unknown: 0 };
    stations.forEach(station => { counts[station.status]++; });
    return counts;
}
