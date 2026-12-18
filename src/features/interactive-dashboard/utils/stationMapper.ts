import type { IStation } from '@/features/spaces/station/types';
import { getStationStatus, type StationStatus } from '../config/stationThresholds.ts';
import { stationVisual } from './stationVisual.ts';
import type { StationData, NotificationCounts } from '../types';
import type { IDashboardStationInfo } from '../../spaces/room/types';
import type { SceneStation, SceneTarget } from '../../telemetry/types';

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
    { trueScale = false, info, slotRotation, cell }: {
        trueScale?: boolean;
        cell?: [number, number];
        info?: IDashboardStationInfo;
        slotRotation?: number;
    } = {},
): StationData {
    const type = info?.type === undefined ? station.type : info.type;
    const geometry = { ...(info?.layout ?? station), type };
    const visual = stationVisual(geometry, { trueScale, kind: station.kind, cell });
    const temperature = station.temperature ?? null;
    const humidity = station.humidity ?? null;
    const powerUsage = station.power_usage ?? null;
    return {
        ...visual,
        sizeMm: {
            width_mm: geometry.width_mm ?? null,
            depth_mm: geometry.depth_mm ?? null,
            height_mm: geometry.height_mm ?? null,
        },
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
        storageItemsCount: info.storage_items_count ?? station.storageItemsCount ?? 0,
        conditionsAt: live?.observed_at ?? null,
        sensorCount: live?.channel_count ?? 0,
    };
}

function sceneNumber(value: string | null | undefined): number | null {
    if (value == null) return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Replaces a station's values and status with the server's room scene (operators only): the server applies
 * the configured thresholds, so the colours match every other client. Power arrives in watts; the 3D view
 * shows kW. Without a scene row the station keeps the client-side fallback.
 */
export function applyScene(station: StationData, scene: SceneStation | undefined): StationData {
    if (!scene) return station;
    const temperature = sceneNumber(scene.metrics.temperature_c?.value);
    const humidity = sceneNumber(scene.metrics.humidity_percent?.value);
    const watts = sceneNumber(scene.metrics.power_w?.value);
    const states = Object.values(scene.metrics).filter((state) => state != null);
    // The scene is refetched on every push, so its newest observation is the station's freshness.
    const observed = states.map((state) => state.observed_at).filter((at): at is string => at != null).sort();
    return {
        ...station,
        temperature: temperature ?? station.temperature,
        humidity: humidity ?? station.humidity,
        powerUsage: watts != null ? watts / 1000 : station.powerUsage,
        status: scene.level.value,
        conditionsAt: observed.at(-1) ?? station.conditionsAt,
        sensorCount: states.length ? states.reduce((sum, state) => sum + state.channel_count, 0) : station.sensorCount,
    };
}

/** Room values for the top bar from the scene: temperature °C, humidity %, power kW. */
export function sceneRoomConditions(room: SceneTarget | undefined) {
    if (!room) return null;
    const watts = sceneNumber(room.metrics.power_w?.value);
    return {
        temperature: sceneNumber(room.metrics.temperature_c?.value),
        humidity: sceneNumber(room.metrics.humidity_percent?.value),
        powerKw: watts != null ? watts / 1000 : null,
        level: room.level.value,
    };
}

export function deriveNotifications(stations: StationData[]): NotificationCounts {
    const counts: NotificationCounts = { ok: 0, warning: 0, critical: 0, unknown: 0 };
    stations.forEach(station => { counts[station.status]++; });
    return counts;
}
