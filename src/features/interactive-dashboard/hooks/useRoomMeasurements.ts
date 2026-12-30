import { type MeasurementSegment } from "../components/scene/MeasurementLayer";
import { useCallback, useMemo, useState } from "react";

/** Distances measured on the floor. Another room starts with none. */
export function useRoomMeasurements(roomId: number | undefined) {
  const [measureState, setMeasureState] = useState<{
    roomId: number | undefined;
    segments: MeasurementSegment[];
  }>({ roomId: undefined, segments: [] });
  const measurements = useMemo(
    () => (measureState.roomId === roomId ? measureState.segments : []),
    [measureState, roomId],
  );
  const addMeasurement = useCallback(
    (start: [number, number, number], end: [number, number, number]) => {
      setMeasureState((prev) => {
        const cur = prev.roomId === roomId ? prev.segments : [];
        return {
          roomId: roomId,
          segments: [...cur, { id: Date.now() + cur.length, start, end }],
        };
      });
    },
    [roomId],
  );
  const clearMeasurements = useCallback(() => {
    setMeasureState({ roomId: roomId, segments: [] });
  }, [roomId]);

  return { measurements, addMeasurement, clearMeasurements };
}
