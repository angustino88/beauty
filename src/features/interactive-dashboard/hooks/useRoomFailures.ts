import { feedNodeIds } from "../utils/roomInsight";
import { type FailedFeed } from "../components/panel/RoomPanel";
import { useCallback, useMemo, useState } from "react";
import type { RoomDcimTopology } from "../api/dcimTopologyApi";

/** The nodes and the feed failed by hand in the what-if view. Another room starts with none. */
export function useRoomFailures(roomId: number | undefined, topology: RoomDcimTopology | null) {
  const [failureState, setFailureState] = useState<{
    roomId: number | undefined;
    ids: number[];
  }>({ roomId: undefined, ids: [] });
  const failedNodeIds = useMemo(
    () => new Set(failureState.roomId === roomId ? failureState.ids : []),
    [failureState, roomId],
  );

  const toggleNodeFailure = useCallback(
    (nodeId: number) => {
      setFailureState((prev) => {
        const cur = prev.roomId === roomId ? prev.ids : [];
        const next = cur.includes(nodeId) ? cur.filter((id) => id !== nodeId) : [...cur, nodeId];
        return { roomId: roomId, ids: next };
      });
    },
    [roomId],
  );

  // "Fail feed A/B" fails every topology node on that bus, on top of any single node failed by hand.
  const [feedFailure, setFeedFailure] = useState<{ roomId: number | undefined; feed: FailedFeed }>({
    roomId: undefined,
    feed: null,
  });
  const failedFeed = feedFailure.roomId === roomId ? feedFailure.feed : null;
  const simulatedFailedIds = useMemo(
    () => new Set([...failedNodeIds, ...(failedFeed ? feedNodeIds(topology, failedFeed) : [])]),
    [failedNodeIds, failedFeed, topology],
  );

  const resetFailures = useCallback(() => {
    setFailureState({ roomId: roomId, ids: [] });
    setFeedFailure({ roomId: roomId, feed: null });
  }, [roomId]);

  return { failedFeed, setFeedFailure, simulatedFailedIds, toggleNodeFailure, resetFailures };
}
