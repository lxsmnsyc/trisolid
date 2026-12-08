/**
 * One-off script that writes `src/assets/solid-block.glb`, the Solid logo block of the hero.
 * The assets visual imports the file with `?three`. Run it again after the block's look or
 * shape changes: `node scripts/export-block.ts`.
 */
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { type BufferGeometry, Group, Mesh, MeshPhysicalMaterial } from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { DEFAULT_LOOK } from '../src/components/hero/look.ts';
import {
  STANCE,
  createDropGeometry,
  getPiecePositions,
  getStanceOffset,
} from '../src/components/hero/solid-block.ts';

const OUTPUT = path.join(import.meta.dirname, '../src/assets/solid-block.glb');

/**
 * `GLTFExporter` reads its binary chunk with `FileReader`, which Node lacks. This stand-in
 * covers the one call it makes.
 */
class NodeFileReader {
  result: ArrayBuffer | undefined;
  onloadend: (() => void) | undefined;

  readAsArrayBuffer(blob: Blob): void {
    blob.arrayBuffer().then(
      (buffer) => {
        this.result = buffer;
        this.onloadend?.();
      },
      (error: unknown) => {
        throw error;
      },
    );
  }
}
Object.assign(globalThis, { FileReader: NodeFileReader });

/** The arcs are sampled coarsely, which keeps the file small and still looks round. */
const SEGMENTS = 10;

function createPieceGeometry(flip: boolean): BufferGeometry {
  // The pieces have no texture, so the UVs go. Without them, equal vertices merge into an index.
  const geometry = createDropGeometry(flip, true, SEGMENTS);
  geometry.deleteAttribute('uv');
  return mergeVertices(geometry);
}

// Like the logo: caps (group 0) in the face color, walls (group 1) in the side color.
function createMaterial(color: string): MeshPhysicalMaterial {
  return new MeshPhysicalMaterial({
    color,
    roughness: DEFAULT_LOOK.roughness,
    clearcoat: DEFAULT_LOOK.clearcoat,
    clearcoatRoughness: DEFAULT_LOOK.clearcoatRoughness,
  });
}
const materials = [createMaterial(DEFAULT_LOOK.faceColor), createMaterial(DEFAULT_LOOK.sideColor)];

function createPiece(name: string, flip: boolean): Mesh {
  const mesh = new Mesh(createPieceGeometry(flip), materials);
  mesh.name = name;
  return mesh;
}

// The two pieces sit where the hero puts them, inside a group that stands the block up.
const block = new Group();
block.name = 'solid-block';
const stance = new Group();
stance.rotation.set(...STANCE);
stance.position.set(...getStanceOffset());
block.add(stance);
const positions = getPiecePositions();
const lower = createPiece('lower', false);
lower.position.set(...positions.lower);
const upper = createPiece('upper', true);
upper.position.set(...positions.upper);
stance.add(lower, upper);

// The binary glTF holds the geometry, the two materials and the node tree.
const exporter = new GLTFExporter();
const result = await exporter.parseAsync(block, { binary: true });
if (!(result instanceof ArrayBuffer)) {
  throw new TypeError('the exporter did not return a binary glTF');
}
await writeFile(OUTPUT, new Uint8Array(result));
process.stdout.write(`wrote ${path.relative(process.cwd(), OUTPUT)}: ${result.byteLength} bytes\n`);
