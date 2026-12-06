import { useMemo } from "react";
import { useLoader } from "@react-three/fiber";
import { SRGBColorSpace, TextureLoader } from "three";
import { Part } from "./Part";
import boardTexture from "./textures/board.png";
import scopeTexture from "./textures/scope.png";
import powerTexture from "./textures/power.png";

const panels = {
  board: boardTexture,
  power: powerTexture,
  scope: scopeTexture,
};

/** Static faceplate artwork. Room observations are shown in the dashboard HUD. */
export function LabInstrument({
  kind,
  selected,
}: {
  kind: keyof typeof panels;
  selected: boolean;
}) {
  const loaded = useLoader(TextureLoader, panels[kind]);
  // The loader's texture is cached and shared, so the sRGB copy is made here rather than mutating it.
  const texture = useMemo(() => {
    const copy = loaded.clone();
    copy.colorSpace = SRGBColorSpace;
    return copy;
  }, [loaded]);
  const trim = selected ? "#ffc65e" : "#506273";
  if (kind === "board") {
    return (
      <group>
        <Part
          size={[0.88, 0.04, 0.62]}
          position={[0, 0.02, 0]}
          color="#17483d"
        />
        <mesh position={[0, 0.041, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.88, 0.62]} />
          <meshStandardMaterial map={texture} roughness={0.62} />
        </mesh>
        <Part
          size={[0.23, 0.045, 0.21]}
          position={[-0.04, 0.065, 0]}
          color="#263039"
        />
        <Part
          size={[0.14, 0.08, 0.15]}
          position={[-0.36, 0.08, 0.09]}
          color="#b8c6cc"
        />
        <Part
          size={[0.014, 0.045, 0.105]}
          position={[-0.433, 0.08, 0.09]}
          color="#17242e"
        />
        {[-1, 1].map((side) => (
          <Part
            key={side}
            size={[0.56, 0.06, 0.036]}
            position={[0, 0.071, side * 0.225]}
            color={selected ? trim : "#263438"}
          />
        ))}
      </group>
    );
  }
  return (
    <group>
      <Part size={[0.92, 0.44, 0.55]} position={[0, 0.25, 0]} color="#acb7bc" />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Part
            size={[0.055, 0.46, 0.58]}
            position={[side * 0.437, 0.254, 0]}
            color={trim}
          />
          <Part
            size={[0.11, 0.035, 0.45]}
            position={[side * 0.34, 0.0175, 0]}
            color="#25323b"
          />
        </group>
      ))}
      <mesh position={[0, 0.25, 0.278]}>
        <planeGeometry args={[0.82, 0.43]} />
        <meshStandardMaterial map={texture} roughness={0.72} />
      </mesh>
      {[0, 1].map((index) => (
        <mesh
          key={index}
          position={[
            kind === "scope" ? -0.31 + index * 0.17 : 0.18 + index * 0.13,
            0.087,
            0.296,
          ]}
        >
          <torusGeometry args={[0.028, 0.009, 6, 14]} />
          <meshStandardMaterial
            color={
              kind === "power" ? (index ? "#29353b" : "#bf4f42") : "#bbc6c9"
            }
          />
        </mesh>
      ))}
      <mesh position={[0.29, 0.23, 0.3]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.049, 0.053, 0.047, 16]} />
        <meshStandardMaterial color="#435460" />
      </mesh>
    </group>
  );
}
