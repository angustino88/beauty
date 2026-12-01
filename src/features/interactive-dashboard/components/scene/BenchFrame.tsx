import { Part } from "./Part";

/** Rear stiffener and folded cable trough beneath a schematic lab bench. */
export function BenchFrame({
  width,
  height,
  depth,
}: {
  width: number;
  height: number;
  depth: number;
}) {
  const rear = -depth * 0.38;
  return (
    <group>
      <Part
        position={[0, height * 0.27, rear]}
        size={[width * 0.94, height * 0.065, depth * 0.047]}
        color="#71818b"
      />
      <Part
        position={[0, height * 0.78, rear]}
        size={[width * 0.9, height * 0.025, depth * 0.16]}
        color="#647780"
      />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Part
            position={[0, height * 0.82, rear + side * depth * 0.078]}
            size={[width * 0.9, height * 0.1, depth * 0.012]}
            color="#82939a"
          />
          <Part
            position={[side * width * 0.4, height * 0.89, rear]}
            size={[width * 0.015, height * 0.22, depth * 0.14]}
            color="#495b64"
          />
        </group>
      ))}
    </group>
  );
}
