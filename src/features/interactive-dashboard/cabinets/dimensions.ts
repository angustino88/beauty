/**
 * Shared millimeter constants for EIA-310 cabinets, 19-inch racks, and visual device presets.
 * All exported GLB geometry converts these constants to meters via `mm()`.
 *
 * These dimensions describe visual appearance only; authoritative U height, power, weight,
 * and port specifications come from the backend's equipment and product-model records.
 */

export const MM_PER_METER = 1000;

export const mm = (millimeters: number): number => millimeters / MM_PER_METER;

/** Standard EIA-310 rack unit pitch (1U = 1.75 in = 44.45 mm). */
export const RACK_U_MM = 44.45;
export const RACK_U_M = mm(RACK_U_MM);

/** Standard cabinet exterior widths and depths in millimeters. */
export const CABINET_WIDTH_STD_MM = 600;
export const CABINET_WIDTH_WIDE_MM = 800;
export const CABINET_DEPTH_MIN_MM = 1000;
export const CABINET_DEPTH_MID_MM = 1100;
export const CABINET_DEPTH_MAX_MM = 1200;

/** Cabinet vertical plinth and roof allowances in millimeters. */
export const CABINET_BASE_MM = 100;
export const CABINET_TOP_MM = 100;

/** 19-inch EIA mounting opening and inner chassis widths in millimeters. */
export const RACK_OPENING_WIDTH_MM = 482.6;
export const RACK_CHASSIS_WIDTH_MM = 444.5;
export const RACK_TRAY_WIDTH_MM = 456;

/** Front and rear setback from cabinet exterior faces to usable rail depth in millimeters. */
export const RACK_FRONT_SETBACK_MM = 80;
export const RACK_REAR_SETBACK_MM = 100;

/** Tray deck and vertical device clearance in millimeters. */
export const TRAY_DECK_THICKNESS_MM = 8;
export const TRAY_CLEARANCE_MM = 6;
export const TRAY_TRAVEL_RATIO = 0.78;

/** Articulated service panel and door travel defaults for StorageSpec. */
export const PANEL_SLIDE_TRAVEL_MM = 180;
export const DOOR_FRONT_OPEN_DEG = -115;
export const DOOR_REAR_OPEN_DEG = 115;

export const usableDepthMm = (cabinetDepthMm: number): number =>
  cabinetDepthMm - RACK_FRONT_SETBACK_MM - RACK_REAR_SETBACK_MM;

export const rackFloorY = (unit: number): number =>
  mm(CABINET_BASE_MM) + (unit - 1) * RACK_U_M;

export const cabinetHeightM = (units: number): number =>
  mm(CABINET_BASE_MM + CABINET_TOP_MM) + units * RACK_U_M;

export const trayTravelM = (cabinetDepthMm: number): number =>
  mm(usableDepthMm(cabinetDepthMm)) * TRAY_TRAVEL_RATIO;
