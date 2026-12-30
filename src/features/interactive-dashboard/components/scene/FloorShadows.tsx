import { useEffect, useRef, useState } from "react";
import { ContactShadows } from "@react-three/drei";
import { addAfterEffect, useThree } from "@react-three/fiber";
import { shadowCastersMark } from "../../utils/shadowCasters";

/** Frames in which the shadows are still drawn after the last change. */
const SETTLED_AFTER = 3;

/**
 * The room's shadows: soft ones where things meet the floor, and those of the main light. Both draw the whole room
 * again and the soft ones are blurred as well, which costs more than the picture itself. A room mostly stands still, so
 * they are drawn only while something that casts a shadow changes.
 */
export function FloorShadows({ floorSize }: { floorSize: number }) {
  const [active, setActive] = useState(true);
  const get = useThree((state) => state.get);
  const progress = useRef({ mark: null as number | null, outdated: true, still: 0 });

  // A new floor size, or a graphics context that lost its pictures, needs new shadows for the same room.
  useEffect(() => {
    const { gl, invalidate } = get();
    const redraw = () => {
      progress.current.mark = null;
      invalidate();
    };
    redraw();
    gl.domElement.addEventListener("webglcontextrestored", redraw);
    return () => {
      gl.domElement.removeEventListener("webglcontextrestored", redraw);
      gl.shadowMap.autoUpdate = true;
    };
  }, [get, floorSize]);

  // After the frame, when every mesh has its new place: a room that draws on demand may not draw another one.
  useEffect(() => addAfterEffect(() => {
    const { gl, scene, invalidate } = get();
    const state = progress.current;
    const mark = shadowCastersMark(scene);
    if (mark !== state.mark) {
      state.mark = mark;
      state.outdated = true;
      state.still = 0;
    } else if (state.outdated && active) {
      state.still += 1;
      if (state.still >= SETTLED_AFTER) state.outdated = false;
    }
    // Asked for, not left to `autoUpdate`: ambient occlusion renders the room again with its solid parts hidden, which
    // would leave an empty shadow map behind. This way only the frame's first render draws it.
    gl.shadowMap.autoUpdate = false;
    if (state.outdated) gl.shadowMap.needsUpdate = true;
    if (state.outdated !== active) setActive(state.outdated);
    // Not at once: the frame loop is about to stop, and would drop the frame but count it as still to come. Every later
    // change would then wait for it and never show.
    if (state.outdated) queueMicrotask(() => invalidate());
  }), [get, active]);

  return (
    <ContactShadows
      frames={active ? Infinity : 0}
      // Centred, although the floor's middle is at z = 0.5: the blur moves the shadows by this offset at each of its
      // four steps. The two metres that the scene adds to the floor size cover the difference.
      position={[0, -1.395, 0]}
      scale={floorSize}
      resolution={1024}
      far={4}
      blur={2.4}
      opacity={0.55}
      color="#020617"
    />
  );
}
