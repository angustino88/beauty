/* eslint-disable react-hooks/set-state-in-effect */
import { getApiErrorMessage, notify } from "@/shared/notifications";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { usePermission } from "@/features/auth/hooks/useCan";
import { useAppDispatch } from "@/app/store";
import { baseApi, attemptRefreshAccessToken } from "@/shared/lib/api";
import { useAuthedWebSocket } from "@/shared/ws/useAuthedWebSocket";
import { getWsBaseUrl } from "@/shared/lib/backendTarget";
import { skipToken } from "@reduxjs/toolkit/query";
import {
  useGetRoomDashboardLayoutQuery,
  useGetRoomsQuery,
  useGetDashboardRoomNamesQuery,
} from "@/features/spaces/room/api";
import {
  useGetDashboardStationsQuery,
  usePlaceStationMutation,
} from "@/features/spaces/station/api";
import type { IStation } from "@/features/spaces/station/types";
import type { IRoom } from "@/features/spaces/room/types";
import {
  deriveNotifications,
  toStationData,
  toRoomSlug,
} from "../utils/stationMapper";
import { floorSpec, nearestAvailableSlot, toSlotAnchors } from "../utils/slotGrid";
import { applyScene, sceneRoomConditions, withStationInfo } from "../utils/stationMapper";
import { useRoomTelemetry } from "./useRoomTelemetry";
import type { FloorSpec, StationData, SlotAnchor } from "../types";

const EMPTY_MODELS: NonNullable<import("@/features/spaces/room/types").IRoomDashboardLayout["visualModels"]> = [];
const ROOM_QUERY = { page: 1, page_size: 100, ordering: "id" } as const;
const dashboardSocketUrl = (token: string) =>
  `${getWsBaseUrl()}/ws/monitoring/dashboard/?token=${encodeURIComponent(token)}`;
const PINNED_KEY = "stationPinnedIds";

function loadPinned(): number[] {
  try {
    return JSON.parse(localStorage.getItem(PINNED_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function savePinned(ids: number[]) {
  try {
    localStorage.setItem(PINNED_KEY, JSON.stringify(ids));
  } catch {
    // ignore localStorage failures
  }
}

function makeFallbackStation(
  id: number,
  sku: string | null,
  name: string | null,
  room: IRoom | null,
): IStation {
  return {
    id,
    sku: sku ?? `STATION-${id}`,
    name: name ?? sku ?? `Station ${id}`,
    rack_manufacturer: null,
    rack_model: null,
    room: room ? { id: room.id, sku: room.sku, name: room.name } : null,
    label: "",
    remark: "",
    primary_owner: null,
    lab_audit: null,
    lifecycle_status: { value: 'in_service', label: 'In service' },
    access_policy: { value: 'open', label: 'Open' },
    condition: { value: 'operational', label: 'Operational' },
    availability: { value: 'available', blocked_by: null, condition: null, reason: null },
    activity_status: { value: 'idle', label: 'Idle' },
  };
}

function updateStationState(
  stations: StationData[],
  id: number,
  position: StationData["position"],
  slotCode: string | null,
): StationData[] {
  return stations.map((station) =>
    station.id === id ? { ...station, position, slotCode } : station,
  );
}

export function useDashboard() {
  const navigate = useNavigate();
  const { roomSlug } = useParams<{ roomSlug?: string }>();
  const operator = usePermission("lab_operations.manage");
  const operationsRooms = useGetRoomsQuery(operator ? ROOM_QUERY : skipToken);
  const dashboardRooms = useGetDashboardRoomNamesQuery(undefined, { skip: operator });
  const { data: roomsData, isLoading: roomsLoading } = operator ? operationsRooms : dashboardRooms;
  const dispatch = useAppDispatch();
  useAuthedWebSocket({
    enabled: true,
    urlFactory: dashboardSocketUrl,
    onUnauthorized: async () => Boolean(await attemptRefreshAccessToken(dispatch)),
    onMessage: ({ type, event_type, data }) => {
      if (type !== "monitoring_update" || event_type !== "bench_layout_updated") return;
      const id = (data as { bench_id?: number } | null)?.bench_id;
      if (typeof id === "number") dispatch(baseApi.util.invalidateTags([
        { type: "Bench", id: `layout-${id}` }, { type: "ResourceMapping", id: `bench-layout-${id}` },
      ]));
    },
  });
  const [placeStation] = usePlaceStationMutation();

  const rooms = useMemo(() => roomsData?.data ?? [], [roomsData?.data]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [pinnedIds, setPinnedIds] = useState<number[]>(loadPinned);
  const [stationState, setStationState] = useState<StationData[]>([]);

  useEffect(() => {
    savePinned(pinnedIds);
  }, [pinnedIds]);

  useEffect(() => {
    if (!rooms.length) return;

    if (!roomSlug) {
      navigate(`/dashboard/3d/${toRoomSlug(rooms[0].name)}`, { replace: true });
      return;
    }

    const idx = rooms.findIndex((room) => toRoomSlug(room.name) === roomSlug);
    if (idx === -1) {
      navigate(`/dashboard/3d/${toRoomSlug(rooms[0].name)}`, { replace: true });
      return;
    }

    if (idx !== currentIndex) {
      setCurrentIndex(idx);
    }
  }, [currentIndex, navigate, roomSlug, rooms]);

  const currentRoom = rooms[currentIndex] ?? null;
  const { currentData: stationsData, isFetching: stationsLoading } = useGetDashboardStationsQuery(operator && currentRoom ? currentRoom.id : skipToken);
  const allStations = useMemo(() => stationsData?.data ?? [], [stationsData?.data]);
  const {
    currentData: layoutData,
    isLoading: layoutLoading,
    refetch: refetchLayout,
  } = useGetRoomDashboardLayoutQuery(currentRoom ? { id: currentRoom.id, reader: !operator } : skipToken);

  const scene = useRoomTelemetry(currentRoom?.id ?? null, operator);
  const sceneStations = useMemo(
    () => new Map((scene?.stations ?? []).map((row) => [row.id, row])),
    [scene?.stations],
  );

  const floor: FloorSpec = useMemo(
    () =>
      floorSpec(
        {
          rows: layoutData?.room.rows ?? currentRoom?.rows,
          cols: layoutData?.room.cols ?? currentRoom?.cols,
          width_m: layoutData?.room.width_m,
          length_m: layoutData?.room.length_m,
        },
        layoutData?.slots ?? [],
      ),
    [layoutData?.room, layoutData?.slots, currentRoom?.cols, currentRoom?.rows],
  );
  const slotAnchors: SlotAnchor[] = useMemo(
    () => toSlotAnchors(layoutData?.slots ?? [], floor),
    [layoutData?.slots, floor],
  );

  useEffect(() => {
    if (!currentRoom || !layoutData) {
      setStationState([]);
      return;
    }

    const stationById = new Map<number, IStation>(
      allStations.map((station) => [station.id, station]),
    );
    const slotByCode = new Map(
      slotAnchors.map((slot) => [slot.slotCode, slot]),
    );
    const next: StationData[] = [];

    for (const slot of layoutData.slots) {
      if (!slot.rack) continue;
      const detail =
        stationById.get(slot.rack.id) ??
        makeFallbackStation(
          slot.rack.id,
          slot.rack.sku,
          slot.rack.name,
          currentRoom,
        );
      const anchor = slotByCode.get(slot.slot_code);
      const info = layoutData.stations?.[detail.id];
      next.push(
        withStationInfo(
          {
            ...toStationData(detail, anchor?.position ?? null, slot.slot_code, {
              trueScale: floor.measured,
              info,
              slotRotation: floor.measured ? anchor?.rotation : undefined,
            }),
            slots: layoutData.contents && (layoutData.contents[detail.id] ?? []),
            visualModelId: layoutData.station_models?.[detail.id] ?? null,
          },
          info,
        ),
      );
    }

    for (const station of layoutData.unplaced_racks) {
      const detail =
        stationById.get(station.id) ??
        makeFallbackStation(station.id, station.sku, station.name, currentRoom);
      const info = layoutData.stations?.[detail.id];
      next.push(withStationInfo({
        ...toStationData(detail, null, null, { trueScale: floor.measured, info }),
        slots: layoutData.contents?.[detail.id],
        visualModelId: layoutData.station_models?.[detail.id],
      }, info));
    }

    setStationState(next.map((station) => applyScene(station, sceneStations.get(station.id))));
  }, [allStations, currentRoom, layoutData, slotAnchors, floor.measured, sceneStations]);

  const moveStation = useCallback(
    (id: number, position: [number, number, number]) => {
      if (!currentRoom) return;
      const targetSlot = nearestAvailableSlot(position, slotAnchors, id);
      if (!targetSlot) {
        notify.warning("No available slot", {
          description: "Free a slot in this room before placing the station.",
        });
        return;
      }

      setStationState((prev) =>
        updateStationState(prev, id, targetSlot.position, targetSlot.slotCode),
      );
      void placeStation({ stationId: id, body: { room_id: currentRoom.id, slot_id: targetSlot.id } })
        .unwrap()
        .then(() => {
          void refetchLayout();
        })
        .catch((err: unknown) => {
          const status = (err as { status?: number }).status;
          if (status === 409) {
            notify.warning("Slot already occupied", {
              description: "Choose an empty slot and try again.",
            });
          } else {
            notify.error("Unable to place station", {
              description: getApiErrorMessage(err, "Please try again."),
            });
          }
          void refetchLayout();
        });
    },
    [currentRoom, placeStation, refetchLayout, slotAnchors],
  );

  const addStation = useCallback(() => {
    const occupiedSlotCodes = new Set(
      stationState
        .filter((station) => station.position != null && station.slotCode)
        .map((station) => station.slotCode as string),
    );
    const firstEmptySlot = slotAnchors.find(
      (slot) => !occupiedSlotCodes.has(slot.slotCode),
    );
    if (!firstEmptySlot) return null;

    let addedId: number | null = null;
    setStationState((prev) =>
      prev.map((station) => {
        if (addedId === null && station.position == null) {
          addedId = station.id;
          return {
            ...station,
            position: firstEmptySlot.position,
            slotCode: firstEmptySlot.slotCode,
          };
        }
        return station;
      }),
    );
    if (!addedId) return null;
    return { id: addedId, position: firstEmptySlot.position };
  }, [stationState, slotAnchors]);

  const cancelAdd = useCallback((id: number) => {
    setStationState((prev) => updateStationState(prev, id, null, null));
  }, []);

  const deleteStation = useCallback(
    (id: number) => {
      setStationState((prev) => updateStationState(prev, id, null, null));
      void placeStation({ stationId: id, body: { room_id: null, slot_id: null } })
        .unwrap()
        .then(() => {
          void refetchLayout();
        })
        .catch((err: unknown) => {
          notify.error("Unable to remove station from layout", {
            description: getApiErrorMessage(err, "Please try again."),
          });
          void refetchLayout();
        });
    },
    [placeStation, refetchLayout],
  );

  const stations = useMemo(
    () => stationState.filter((station) => station.position != null),
    [stationState],
  );

  const unplacedCount = useMemo(
    () => stationState.filter((station) => station.position == null).length,
    [stationState],
  );

  const notifications = useMemo(() => deriveNotifications(stations), [stations]);

  const goPrev = useCallback(() => {
    if (!rooms.length) return;
    const nextIndex = (currentIndex - 1 + rooms.length) % rooms.length;
    navigate(`/dashboard/3d/${toRoomSlug(rooms[nextIndex].name)}`);
  }, [currentIndex, navigate, rooms]);

  const goNext = useCallback(() => {
    if (!rooms.length) return;
    const nextIndex = (currentIndex + 1) % rooms.length;
    navigate(`/dashboard/3d/${toRoomSlug(rooms[nextIndex].name)}`);
  }, [currentIndex, navigate, rooms]);

  const selectRoom = useCallback(
    (roomId: number) => {
      const target = rooms.find((room) => room.id === roomId);
      if (target) {
        navigate(`/dashboard/3d/${toRoomSlug(target.name)}`);
      }
    },
    [navigate, rooms],
  );

  const togglePin = useCallback((id: number) => {
    setPinnedIds((prev) => {
      const next = prev.includes(id)
        ? prev.filter((value) => value !== id)
        : [...prev, id];
      return next;
    });
  }, []);

  return {
    stations,
    loading: roomsLoading || stationsLoading || layoutLoading,
    notifications,
    moveStation,
    addStation,
    cancelAdd,
    deleteStation,
    unplacedCount,
    rooms,
    currentRoom,
    selectRoom,
    goPrev,
    goNext,
    slotAnchors,
    floor,
    roomConditions: layoutData?.room.conditions ?? null,
    sceneRoom: sceneRoomConditions(scene?.room),
    gateway: scene?.gateway ?? null,
    roomModels: layoutData ? layoutData.visualModels : EMPTY_MODELS,
    pinnedIds,
    togglePin,
  };
}
