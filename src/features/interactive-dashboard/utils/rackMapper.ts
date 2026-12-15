import type { IRack } from '@/features/spaces/station/types';
import { getRackStatus } from '../config/rackThresholds.ts';
import type { RackData, NotificationCounts } from '../types';

export function toRoomSlug(name: string): string {
    return name.toLowerCase().trim().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
}

export function toRackData(
    rack: IRack,
    position: [number, number, number] | null,
    slotCode: string | null,
): RackData {
    const temperature = rack.temperature ?? null;
    const humidity = rack.humidity ?? null;
    const powerUsage = rack.power_usage ?? null;
    return {
        id: rack.id,
        name: rack.name,
        temperature,
        humidity,
        powerUsage,
        status: getRackStatus(temperature, powerUsage, humidity),
        position,
        slotCode,
        manufacturer: rack.rack_manufacturer?.manufacturer_name ?? null,
        model: rack.rack_model?.model_name ?? null,
    };
}

export function deriveNotifications(racks: RackData[]): NotificationCounts {
    const counts: NotificationCounts = { ok: 0, warning: 0, critical: 0, unknown: 0 };
    racks.forEach(r => { counts[r.status]++; });
    return counts;
}
