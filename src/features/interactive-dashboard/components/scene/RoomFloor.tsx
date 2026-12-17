import * as THREE from 'three';
import { useEffect, useMemo } from 'react';
import type { FloorSpec } from '../../types';
import { floorFinish, floorTileMetres, type FloorFinish } from '../../hooks/useFloorFinish';

interface RoomFloorProps {
    floor: FloorSpec;
    /** Draw the generic glass shell; off when the room's own walls come from its geometry. */
    shell?: boolean;
    /** Floor finish; a neutral raised floor by default. */
    finish?: FloorFinish;
    /** Raised-floor tile edge from the room's floor tiles, in mm; 600 mm when not recorded. */
    tileMm?: number | null;
}


const FLOOR_Y        = -1.4;
const THICKNESS      = 0.3;
const WALL_H         = 0.62;
const FLOOR_Z_OFFSET = 0.5;
/** Linear multiplier on the floor texture, calibrated so the lit floor renders near its swatch colour. */
const FLOOR_LIGHT_BALANCE = 0.42;
const FLOOR_TINT = new THREE.Color().setScalar(FLOOR_LIGHT_BALANCE);

export function RoomFloor({ floor, shell = true, finish = floorFinish(null), tileMm }: RoomFloorProps) {
    const { floorWidth, floorDepth } = floor;

    const HALF_W       = floorWidth  / 2;
    const HALF_D       = floorDepth  / 2;
    const SLAB_Y       = FLOOR_Y - THICKNESS / 2;
    const WALL_CENTER_Y = FLOOR_Y + WALL_H / 2;

    const tileTexture = useMemo(() => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width  = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d')!;

        // A neutral finish, distinct from the racks and the selection outline; seams stay subtle.
        ctx.fillStyle = finish.base;
        ctx.fillRect(0, 0, size, size);
        if (finish.key === 'concrete') {
            // A light aggregate speckle, the same on every tile so the repeat stays calm.
            let seed = 7;
            for (let i = 0; i < 900; i += 1) {
                seed = (seed * 16807) % 2147483647;
                const x = seed % size;
                seed = (seed * 16807) % 2147483647;
                const y = seed % size;
                ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.08)';
                ctx.fillRect(x, y, 2, 2);
            }
        } else if (finish.key === 'raised') {
            ctx.fillStyle = 'rgba(255,255,255,0.18)';
            ctx.fillRect(size * 0.05, size * 0.05, size * 0.90, size * 0.90);
        }

        ctx.strokeStyle = finish.seam;
        ctx.lineWidth = size * (finish.key === 'raised' ? 0.016 : 0.008);
        ctx.strokeRect(size * 0.008, size * 0.008, size - size * 0.016, size - size * 0.016);

        if (finish.fasteners && finish.fastener) {
            ctx.fillStyle = finish.fastener;
            const dot = size * 0.055;
            for (const [dx, dy] of [[dot, dot], [size - dot, dot], [dot, size - dot], [size - dot, size - dot]]) {
                ctx.beginPath();
                ctx.arc(dx, dy, size * 0.011, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        // Scene units are metres on every floor, so tiles are drawn at their real size.
        const tile = floorTileMetres(finish, tileMm);
        tex.repeat.set(floorWidth / tile, floorDepth / tile);
        tex.anisotropy = 4;
        return tex;
    }, [floorWidth, floorDepth, finish, tileMm]);

    useEffect(() => () => tileTexture.dispose(), [tileTexture]);

    return (
        <group position={[0, 0, FLOOR_Z_OFFSET]}>
            {/* Floor slab + lower structural plinth trim */}
            <mesh position={[0, SLAB_Y, 0]} receiveShadow>
                <boxGeometry args={[floorWidth, THICKNESS, floorDepth]} />
                {/* The floor faces every light at once (sun, sky, ambient and the overhead studio panel), so it is lit
                    about twice as strongly as a rack's sides; FLOOR_LIGHT_BALANCE brings it back to its swatch colour
                    instead of washing out to white. */}
                <meshStandardMaterial
                    map={tileTexture}
                    color={FLOOR_TINT}
                    roughness={finish.roughness}
                    metalness={0}
                    envMapIntensity={finish.sheen}
                />
            </mesh>
            <mesh position={[0, SLAB_Y - THICKNESS / 2 - 0.03, 0]}>
                <boxGeometry args={[floorWidth + 0.16, 0.06, floorDepth + 0.16]} />
                <meshStandardMaterial color="#0d1827" roughness={0.85} metalness={0.35} />
            </mesh>

            {shell && (<>
            {/* Baseboards */}
            <Baseboard position={[0,      FLOOR_Y + 0.06, -HALF_D]} size={[floorWidth, 0.18, 0.08]} />
            <Baseboard position={[0,      FLOOR_Y + 0.04,  HALF_D]} size={[floorWidth, 0.12, 0.08]} />
            <Baseboard position={[-HALF_W, FLOOR_Y + 0.06, 0]}      size={[0.08, 0.18, floorDepth]} />
            <Baseboard position={[ HALF_W, FLOOR_Y + 0.06, 0]}      size={[0.08, 0.18, floorDepth]} />

            {/* Front entrance threshold accent bar (+Z side) */}
            <mesh position={[0, FLOOR_Y + 0.015, HALF_D + 0.045]}>
                <boxGeometry args={[Math.min(2.6, floorWidth * 0.28), 0.03, 0.04]} />
                <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={1.1} toneMapped={false} />
            </mesh>

            {/* Corner architectural columns */}
            {([-HALF_W, HALF_W] as const).flatMap((x) =>
                ([-HALF_D, HALF_D] as const).map((z) => (
                    <mesh key={`col-${x}-${z}`} position={[x, FLOOR_Y + (z < 0 ? WALL_H / 2 + 0.04 : 0.12), z]} castShadow>
                        <boxGeometry args={[0.14, z < 0 ? WALL_H + 0.08 : 0.24, 0.14]} />
                        <meshStandardMaterial color="#334a63" metalness={0.65} roughness={0.35} />
                    </mesh>
                )),
            )}

            {/* Glass partition walls — back, left, right (front open) with brushed aluminum top rail */}
            <GlassWall position={[0,      WALL_CENTER_Y, -HALF_D]} size={[floorWidth, WALL_H, 0.06]} />
            <GlassWall position={[-HALF_W, WALL_CENTER_Y, 0]}      size={[0.06, WALL_H, floorDepth]} />
            <GlassWall position={[ HALF_W, WALL_CENTER_Y, 0]}      size={[0.06, WALL_H, floorDepth]} />

            <WallRail position={[0,       FLOOR_Y + WALL_H + 0.02, -HALF_D]} size={[floorWidth + 0.08, 0.04, 0.09]} />
            <WallRail position={[-HALF_W, FLOOR_Y + WALL_H + 0.02, 0]}       size={[0.09, 0.04, floorDepth + 0.08]} />
            <WallRail position={[ HALF_W, FLOOR_Y + WALL_H + 0.02, 0]}       size={[0.09, 0.04, floorDepth + 0.08]} />
            </>)}
        </group>
    );
}

function Baseboard({ position, size }: {
    position: [number, number, number];
    size:     [number, number, number];
}) {
    return (
        <mesh position={position} receiveShadow castShadow>
            <boxGeometry args={size} />
            <meshStandardMaterial color="#364e67" roughness={0.7} metalness={0.35} />
        </mesh>
    );
}

function WallRail({ position, size }: {
    position: [number, number, number];
    size:     [number, number, number];
}) {
    return (
        <mesh position={position} castShadow>
            <boxGeometry args={size} />
            <meshStandardMaterial color="#4e6b88" roughness={0.35} metalness={0.75} />
        </mesh>
    );
}

function GlassWall({ position, size }: {
    position: [number, number, number];
    size:     [number, number, number];
}) {
    return (
        <mesh position={position} castShadow receiveShadow>
            <boxGeometry args={size} />
            <meshPhysicalMaterial
                color="#9cd8f0"
                transparent opacity={0.18} roughness={0.06} metalness={0.1}
                transmission={0.7} thickness={0.25} ior={1.5} depthWrite={false}
            />
        </mesh>
    );
}