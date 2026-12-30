/* eslint-disable react-hooks/set-state-in-effect */
import { getApiErrorMessage, notify } from "@/shared/notifications";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { usePermission } from "@/features/auth/hooks/useCan";
import { useAppDispatch } from "@/app/store";
import { baseApi, attemptRefreshAccessToken } from "@/shared/lib/api";
import { useAuthedWebSocket } from "@/shared/ws/useAuthedWebSocket";
import { getWsBaseUrl } from "@/shared/lib/backendTarget";
import { skipToken } from "@reduxjs/toolkit/query";
import {
  useGetRoomDashboardLayoutQuery,
  useGetAllRoomsQuery,
  useGetDashboardRoomNamesQuery,
} from "@/features/spaces/room/api";
import {
  useGetDashboardStationsQuery,
  usePlaceStationMutation,
} from "@/features/spaces/station/api";
import type { IStation } from "@/features/spaces/station/types";
import type { IRoom, IRoomDashboardSlot } from "@/features/spaces/room/types";
import {
  useBootstrapRoomTopologyMutation,
  useCreateDcimContainmentZoneMutation,
  useCreateDcimLinkMutation,
  useCreateDcimNodeMutation,
  useDeleteDcimContainmentZoneMutation,
  useDeleteDcimLinkMutation,
  useUpdateDcimLinkMutation,
  useDeleteDcimNodeMutation,
  useGetRoomDcimTopologyQuery,
  type CreateDcimContainmentZonePayload,
  type CreateDcimLinkPayload,
  type CreateDcimNodePayload,
} from "../api/dcimTopologyApi";
import {
  deriveNotifications,
  toStationData,
  withStationInfo,
} from "../utils/stationMapper";
import { findRoomIndex, roomPath } from "../utils/roomPath";
import { floorSpec, gridCellSize, nearestAvailableSlot, toSlotAnchors } from "../utils/slotGrid";
import { applyScene, sceneRoomConditions } from "../utils/stationMapper";
import { useRoomTelemetry } from "./useRoomTelemetry";
import { dashboardInvalidations, type DashboardContext } from "../utils/dashboardEvents";
import type { FloorSpec, StationData, SlotAnchor } from "../types";

const EMPTY_MODELS: NonNullable<import("@/features/spaces/room/types").IRoomDashboardLayout["visualModels"]> = [];
const EMPTY_SLOTS: IRoomDashboardSlot[] = [];
const dashboardSocketUrl = (token: string) =>
  `${getWsBaseUrl()}/ws/monitoring/dashboard/?token=${encodeURIComponent(token)}`;
const PINNED_KEY = "stationPinnedIds";
/**
 * The topology's power and thermal summaries are computed from live telemetry on the server, so they age
 * with the readings; the response carries an ETag, which keeps an unchanged poll at a 304.
 */
const TOPOLOGY_REFRESH_MS = 60_000;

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
    lifecycle_status: { value: "in_service", label: "In service" },
    access_policy: { value: "open", label: "Open" },
    condition: { value: "operational", label: "Operational" },
    availability: { value: "available", blocked_by: null, condition: null, reason: null },
    activity_status: { value: "idle", label: "Idle" },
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
  // Telemetry alerts link to `/dashboard/3d?room={id}`.
  const [searchParams] = useSearchParams();
  const roomQuery = searchParams.get("room");
  const operator = usePermission("lab_operations.manage");
  // Both lists read every page: a room past the first 100 must still be reachable by name in the URL.
  const operationsRooms = useGetAllRoomsQuery(undefined, { skip: !operator });
  const dashboardRooms = useGetDashboardRoomNamesQuery(undefined, { skip: operator });
  const { data: roomsData, isLoading: roomsLoading } = operator ? operationsRooms : dashboardRooms;
  const dispatch = useAppDispatch();
  // One dashboard socket: bench layouts, rack mounts and the room's DCIM topology refresh from its events.
  const eventContext = useRef<DashboardContext>({ roomId: null, stationIds: new Set() });
  useAuthedWebSocket({
    enabled: true,
    urlFactory: dashboardSocketUrl,
    onUnauthorized: async () => Boolean(await attemptRefreshAccessToken(dispatch)),
    onMessage: (message) => {
      const tags = dashboardInvalidations(message, eventContext.current);
      if (tags.length) dispatch(baseApi.util.invalidateTags(tags));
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

    // `?room=` is always an id, never a name: a room called "101" must not catch the alert of room 101.
    const idx = roomSlug ? findRoomIndex(rooms, roomSlug) : rooms.findIndex((room) => String(room.id) === roomQuery);
    if (idx === -1) {
      navigate(roomPath(rooms[0]), { replace: true });
      return;
    }

    if (idx !== currentIndex) {
      setCurrentIndex(idx);
    }
  }, [currentIndex, navigate, roomQuery, roomSlug, rooms]);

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

  const {
    currentData: topologyData,
    isFetching: topologyLoading,
  } = useGetRoomDcimTopologyQuery(currentRoom?.id ?? skipToken, { pollingInterval: TOPOLOGY_REFRESH_MS });

  const [bootstrapTopologyMut] = useBootstrapRoomTopologyMutation();
  const [createNodeMut] = useCreateDcimNodeMutation();
  const [deleteNodeMut] = useDeleteDcimNodeMutation();
  const [createLinkMut] = useCreateDcimLinkMutation();
  const [updateLinkMut] = useUpdateDcimLinkMutation();
  const [deleteLinkMut] = useDeleteDcimLinkMutation();
  const [createZoneMut] = useCreateDcimContainmentZoneMutation();
  const [deleteZoneMut] = useDeleteDcimContainmentZoneMutation();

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

    const stationById = new Map<number, IStation>(allStations.map((station) => [station.id, station]));
    const slotByCode = new Map(slotAnchors.map((slot) => [slot.slotCode, slot]));
    // On a slot grid each station stands in a cell; it keeps its real size unless it cannot turn inside it.
    const cell = floor.measured ? undefined : gridCellSize(floor);
    const next: StationData[] = [];

    for (const slot of layoutData.slots) {
      if (!slot.rack) continue;
      const detail =
        stationById.get(slot.rack.id) ??
        makeFallbackStation(slot.rack.id, slot.rack.sku, slot.rack.name, currentRoom);
      const anchor = slotByCode.get(slot.slot_code);
      const info = layoutData.stations?.[detail.id];
      next.push(
        withStationInfo(
          {
            ...toStationData(detail, anchor?.position ?? null, slot.slot_code, {
              trueScale: floor.measured,
              cell,
              info,
              slotRotation: floor.measured ? anchor?.rotation : undefined,
            }),
            slots: layoutData.contents && (layoutData.contents[detail.id] ?? []),
            storedItems: layoutData.stored?.[detail.id],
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
        ...toStationData(detail, null, null, { trueScale: floor.measured, cell, info }),
        slots: layoutData.contents?.[detail.id],
        storedItems: layoutData.stored?.[detail.id],
        visualModelId: layoutData.station_models?.[detail.id],
      }, info));
    }

    setStationState(next.map((station) => applyScene(station, sceneStations.get(station.id))));
  }, [allStations, currentRoom, layoutData, slotAnchors, floor, sceneStations]);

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

      setStationState((prev) => updateStationState(prev, id, targetSlot.position, targetSlot.slotCode));
      void placeStation({ stationId: id, body: { room_id: currentRoom.id, slot_id: targetSlot.id } })
        .unwrap()
        .then(() => {
          void refetchLayout();
        })
        .catch((err: unknown) => {
          const status = (err as { status?: number }).status;
          if (status === 409) {
            // Taken slot, or a spot the station cannot physically stand on (overlap, past a wall).
            notify.warning("Station not moved", {
              description: getApiErrorMessage(err, "Choose another slot and try again."),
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
    const firstEmptySlot = slotAnchors.find((slot) => !occupiedSlotCodes.has(slot.slotCode));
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

  const bootstrapTopology = useCallback(
    async (isReplace = false) => {
      if (!currentRoom) return;
      try {
        await bootstrapTopologyMut({ roomId: currentRoom.id, is_replace: isReplace }).unwrap();
        notify.success(isReplace ? "Rebuilt 2N facility topology" : "Bootstrapped 2N power, cooling & containment topology");
      } catch (err: unknown) {
        notify.error("Unable to bootstrap DCIM topology", {
          description: getApiErrorMessage(err, "Check permissions and try again."),
        });
      }
    },
    [currentRoom, bootstrapTopologyMut],
  );

  const createNode = useCallback(
    async (body: CreateDcimNodePayload) => {
      if (!currentRoom) return;
      try {
        await createNodeMut({ roomId: currentRoom.id, body }).unwrap();
        notify.success(`Added facility node ${body.code.toUpperCase()}`);
      } catch (err: unknown) {
        notify.error("Unable to add facility node", {
          description: getApiErrorMessage(err, "Check code uniqueness and coordinates."),
        });
      }
    },
    [currentRoom, createNodeMut],
  );

  const deleteNode = useCallback(
    async (nodeId: number) => {
      if (!currentRoom) return;
      try {
        await deleteNodeMut({ nodeId, roomId: currentRoom.id }).unwrap();
        notify.success("Removed facility node");
      } catch (err: unknown) {
        notify.error("Unable to remove facility node", {
          description: getApiErrorMessage(err, "Please try again."),
        });
      }
    },
    [currentRoom, deleteNodeMut],
  );

  /** Resolves to whether the cable was saved, so that the form keeps what was typed when it was not. */
  const createLink = useCallback(
    async (body: CreateDcimLinkPayload) => {
      if (!currentRoom) return false;
      try {
        await createLinkMut({ roomId: currentRoom.id, body }).unwrap();
        notify.success("Connected topology circuit");
        return true;
      } catch (err: unknown) {
        notify.error("Unable to create cable link", {
          description: getApiErrorMessage(err, "Verify endpoints belong to this room."),
        });
        return false;
      }
    },
    [currentRoom, createLinkMut],
  );

  const updateLink = useCallback(
    async (linkId: number, body: Partial<CreateDcimLinkPayload>) => {
      if (!currentRoom) return false;
      try {
        await updateLinkMut({ linkId, roomId: currentRoom.id, body }).unwrap();
        notify.success("Saved cable");
        return true;
      } catch (err: unknown) {
        notify.error("Unable to save cable", {
          description: getApiErrorMessage(err, "Please try again."),
        });
        return false;
      }
    },
    [currentRoom, updateLinkMut],
  );

  const deleteLink = useCallback(
    async (linkId: number) => {
      if (!currentRoom) return;
      try {
        await deleteLinkMut({ linkId, roomId: currentRoom.id }).unwrap();
        notify.success("Removed topology link");
      } catch (err: unknown) {
        notify.error("Unable to remove link", {
          description: getApiErrorMessage(err, "Please try again."),
        });
      }
    },
    [currentRoom, deleteLinkMut],
  );

  const createZone = useCallback(
    async (body: CreateDcimContainmentZonePayload) => {
      if (!currentRoom) return;
      try {
        await createZoneMut({ roomId: currentRoom.id, body }).unwrap();
        notify.success(`Added containment zone ${body.code.toUpperCase()}`);
      } catch (err: unknown) {
        notify.error("Unable to create containment zone", {
          description: getApiErrorMessage(err, "Verify unique code and valid temperature range."),
        });
      }
    },
    [currentRoom, createZoneMut],
  );

  const deleteZone = useCallback(
    async (zoneId: number) => {
      if (!currentRoom) return;
      try {
        await deleteZoneMut({ zoneId, roomId: currentRoom.id }).unwrap();
        notify.success("Removed containment zone");
      } catch (err: unknown) {
        notify.error("Unable to remove containment zone", {
          description: getApiErrorMessage(err, "Please try again."),
        });
      }
    },
    [currentRoom, deleteZoneMut],
  );

  useEffect(() => {
    eventContext.current = {
      roomId: currentRoom?.id ?? null,
      stationIds: new Set(stationState.map((station) => station.id)),
    };
  }, [currentRoom?.id, stationState]);

  const stations = useMemo(() => stationState.filter((station) => station.position != null), [stationState]);
  const unplacedCount = useMemo(() => stationState.filter((station) => station.position == null).length, [stationState]);
  const notifications = useMemo(() => deriveNotifications(stations), [stations]);

  const goPrev = useCallback(() => {
    if (!rooms.length) return;
    const nextIndex = (currentIndex - 1 + rooms.length) % rooms.length;
    navigate(roomPath(rooms[nextIndex]));
  }, [currentIndex, navigate, rooms]);

  const goNext = useCallback(() => {
    if (!rooms.length) return;
    const nextIndex = (currentIndex + 1) % rooms.length;
    navigate(roomPath(rooms[nextIndex]));
  }, [currentIndex, navigate, rooms]);

  const selectRoom = useCallback(
    (roomId: number) => {
      const target = rooms.find((room) => room.id === roomId);
      if (target) navigate(roomPath(target));
    },
    [navigate, rooms],
  );

  const togglePin = useCallback((id: number) => {
    setPinnedIds((prev) => (prev.includes(id) ? prev.filter((value) => value !== id) : [...prev, id]));
  }, []);

  return {
    stations,
    loading: roomsLoading || stationsLoading || layoutLoading,
    topologyLoading,
    topology: topologyData ?? null,
    notifications,
    moveStation,
    addStation,
    cancelAdd,
    deleteStation,
    bootstrapTopology,
    createNode,
    deleteNode,
    createLink,
    updateLink,
    deleteLink,
    createZone,
    deleteZone,
    unplacedCount,
    rooms,
    currentRoom,
    selectRoom,
    goPrev,
    goNext,
    slotAnchors,
    floor,
    roomConditions: layoutData?.room.conditions ?? null,
    /** Walls, columns, tile kinds and floor rating; `null` until the room layout loads. */
    roomPlan: layoutData?.room ?? null,
    /** The room's slots with their plan coordinates, for the wall editor. */
    roomSlots: layoutData?.slots ?? EMPTY_SLOTS,
    sceneRoom: sceneRoomConditions(scene?.room),
    gateway: scene?.gateway ?? null,
    roomModels: layoutData ? layoutData.visualModels : EMPTY_MODELS,
    pinnedIds,
    togglePin,
  };
}
