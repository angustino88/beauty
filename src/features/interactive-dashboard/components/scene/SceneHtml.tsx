import type { ComponentProps } from "react";
import { Html } from "@react-three/drei";
import { useThree } from "@react-three/fiber";

/**
 * drei's `Html`, mounted once the canvas has connected its events. `Html` attaches to the connected element and, when
 * that changes, creates a second React root on the same node. A label mounted before the connection therefore lost its
 * content and raised a `removeChild` error when it was taken away.
 */
export function SceneHtml(props: ComponentProps<typeof Html>) {
  const connected = useThree((state) => state.events.connected);
  return connected ? <Html {...props} /> : null;
}
