import { Part } from "./Part";

const alloy = "#bdc9cf",
  graphite = "#293745",
  inset = "#17232d";
type Kind = "microscope" | "chamber" | "hil" | "logicAnalyzer" | "solder";
type Vector = [number, number, number];

function Barrel({
  at,
  radius,
  length,
  color = graphite,
}: {
  at: Vector;
  radius: number;
  length: number;
  color?: string;
}) {
  return (
    <mesh position={at} castShadow>
      <cylinderGeometry args={[radius, radius, length, 16]} />
      <meshStandardMaterial color={color} roughness={0.43} metalness={0.35} />
    </mesh>
  );
}

export function TestEquipment({ kind }: { kind: Kind }) {
  if (kind === "microscope")
    return (
      <group>
        <Part
          size={[0.57, 0.055, 0.58]}
          position={[0, 0.028, 0]}
          color={graphite}
        />
        <Part
          size={[0.43, 0.015, 0.35]}
          position={[0, 0.064, 0.05]}
          color="#cad3d2"
        />
        <Barrel
          at={[0, 0.37, -0.2]}
          radius={0.032}
          length={0.63}
          color={alloy}
        />
        <Part
          size={[0.15, 0.08, 0.3]}
          position={[0, 0.48, -0.09]}
          color={graphite}
        />
        <Barrel
          at={[0, 0.47, 0.05]}
          radius={0.097}
          length={0.24}
          color={alloy}
        />
        <Barrel at={[0, 0.32, 0.05]} radius={0.072} length={0.07} />
        {[-1, 1].map((side) => (
          <group
            key={side}
            position={[side * 0.047, 0.58, 0.05]}
            rotation={[0.34, 0, -side * 0.18]}
          >
            <Barrel at={[0, 0.057, 0]} radius={0.036} length={0.12} />
            <Barrel at={[0, 0.12, 0]} radius={0.045} length={0.035} />
          </group>
        ))}
      </group>
    );
  if (kind === "chamber")
    return (
      <group>
        <Part size={[0.75, 0.66, 0.62]} position={[0, 0.35, 0]} color={alloy} />
        <Part
          size={[0.53, 0.55, 0.035]}
          position={[-0.076, 0.36, 0.319]}
          color={graphite}
        />
        <Part
          size={[0.38, 0.35, 0.017]}
          position={[-0.085, 0.38, 0.345]}
          color="#33515b"
        />
        <Part
          size={[0.03, 0.15, 0.044]}
          position={[0.145, 0.34, 0.35]}
          color={alloy}
        />
        <Part
          size={[0.131, 0.09, 0.018]}
          position={[0.28, 0.55, 0.316]}
          color="#243b47"
        />
        {[0, 1, 2, 3, 4].map((i) => (
          <Part
            key={i}
            size={[0.13, 0.016, 0.012]}
            position={[0.28, 0.14 + i * 0.041, 0.314]}
            color="#51636c"
          />
        ))}
      </group>
    );
  if (kind === "hil")
    return (
      <group>
        <Part
          size={[0.91, 0.48, 0.58]}
          position={[0, 0.25, 0]}
          color={graphite}
        />
        {Array.from({ length: 7 }, (_, i) => (
          <group key={i} position={[(i - 3) * 0.112, 0, 0]}>
            <Part
              size={[0.101, 0.405, 0.033]}
              position={[0, 0.25, 0.3]}
              color={i < 2 ? "#566e7f" : alloy}
            />
            <Part
              size={[0.05, 0.15, 0.025]}
              position={[0, 0.25, 0.324]}
              color={inset}
            />
            <Part
              size={[0.062, 0.018, 0.035]}
              position={[0, 0.078, 0.325]}
              color="#455462"
            />
          </group>
        ))}
      </group>
    );
  if (kind === "logicAnalyzer")
    return (
      <group>
        <Part
          size={[0.58, 0.105, 0.4]}
          position={[0, 0.058, -0.07]}
          color={graphite}
        />
        <Part
          size={[0.51, 0.012, 0.35]}
          position={[0, 0.116, -0.07]}
          color="#8c9ca4"
        />
        <Part
          size={[0.4, 0.065, 0.055]}
          position={[0, 0.059, 0.146]}
          color={inset}
        />
        {[
          "#785a49",
          "#be6053",
          "#cb9450",
          "#d3bb6b",
          "#528f7a",
          "#5186a6",
          "#8e739f",
          "#adb8bd",
        ].map((color, i) => (
          <Part
            key={color}
            size={[0.025, 0.023, 0.125]}
            position={[(i - 3.5) * 0.046, 0.055, 0.214]}
            color={color}
          />
        ))}
      </group>
    );
  return (
    <group>
      <Part
        size={[0.48, 0.34, 0.48]}
        position={[-0.18, 0.17, -0.02]}
        color="#3d5260"
      />
      <Part
        size={[0.29, 0.11, 0.018]}
        position={[-0.18, 0.235, 0.227]}
        color="#172d37"
      />
      <Part
        size={[0.29, 0.055, 0.39]}
        position={[0.255, 0.028, 0.005]}
        color={graphite}
      />
      <group position={[0.25, 0.22, -0.045]} rotation={[0.58, 0, 0]}>
        <Barrel at={[0, 0, 0]} radius={0.065} length={0.22} color={alloy} />
        <Barrel at={[0, 0.17, 0]} radius={0.044} length={0.24} />
        <Barrel
          at={[0, 0.31, 0]}
          radius={0.03}
          length={0.055}
          color="#bf8750"
        />
      </group>
    </group>
  );
}
