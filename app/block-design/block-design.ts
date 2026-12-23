import type { Rng } from "../lib/random";

/**
 * Block design (Kohs, 1920; a core test in the Wechsler scales): copy a red and
 * white pattern with blocks whose faces are all white, all red, or split
 * corner to corner. Designs are harder without lines showing where one block
 * ends and the next begins, because you have to find the blocks in the
 * pattern yourself (Shah & Frith, 1993).
 */

/** White, red, then the four split faces, named by the corner the red half sits in. */
export const FACES = [0, 1, 2, 3, 4, 5] as const;
export type Face = (typeof FACES)[number];
export const WHITE: Face = 0;
export const RED: Face = 1;

export const FACE_NAMES: Record<Face, string> = {
  0: "White",
  1: "Red",
  2: "Red top left",
  3: "Red top right",
  4: "Red bottom right",
  5: "Red bottom left",
};

/** The red triangle of each split face, as points in a unit square. */
export const TRIANGLES: Partial<Record<Face, string>> = {
  2: "0,0 1,0 0,1",
  3: "0,0 1,0 1,1",
  4: "1,0 1,1 0,1",
  5: "0,0 1,1 0,1",
};

// How a face looks after the design around it is flipped or turned.
const FLIP_ACROSS: Face[] = [0, 1, 3, 2, 5, 4]; // left ↔ right
const FLIP_DOWN: Face[] = [0, 1, 5, 4, 3, 2]; // top ↔ bottom
const QUARTER: Face[] = [0, 1, 3, 4, 5, 2]; // a quarter turn clockwise

type Move = { cell: (r: number, c: number, n: number) => [number, number]; face: (f: Face) => Face };

const same: Move = { cell: (r, c) => [r, c], face: (f) => f };
const across: Move = { cell: (r, c, n) => [r, n - 1 - c], face: (f) => FLIP_ACROSS[f] };
const down: Move = { cell: (r, c, n) => [n - 1 - r, c], face: (f) => FLIP_DOWN[f] };
const quarter: Move = { cell: (r, c, n) => [c, n - 1 - r], face: (f) => QUARTER[f] };
const half: Move = { cell: (r, c, n) => [n - 1 - r, n - 1 - c], face: (f) => QUARTER[QUARTER[f]] };
const threeQuarters: Move = { cell: (r, c, n) => [n - 1 - c, r], face: (f) => QUARTER[QUARTER[QUARTER[f]]] };

/** The symmetries a design can have; most real test designs have one. */
const SYMMETRIES: Move[][] = [
  [same],
  [same, across],
  [same, down],
  [same, half],
  [same, quarter, half, threeQuarters],
];

export type Design = Face[];

export const sameDesign = (a: readonly (Face | null)[], b: readonly (Face | null)[]) =>
  a.length === b.length && a.every((f, i) => f === b[i]);

/** A random design, symmetric about one of its axes or its centre most of the time. */
function randomDesign(size: number, rng: Rng): Design {
  const moves = SYMMETRIES[Math.floor(rng() * SYMMETRIES.length)];
  const faces: (Face | null)[] = Array(size * size).fill(null);
  for (let i = 0; i < faces.length; i++) {
    if (faces[i] !== null) continue;
    const r = Math.floor(i / size);
    const images = moves.map((m) => {
      const [r2, c2] = m.cell(r, i % size, size);
      return { at: r2 * size + c2, face: m.face };
    });
    // A block that a flip or turn maps onto itself must look the same after
    // it, which only the plain faces do.
    const onAxis = images.some((im, k) => k > 0 && im.at === i);
    let face: Face;
    if (onAxis) face = rng() < 0.5 ? WHITE : RED;
    else if (i === 0 || rng() < 0.5) face = (2 + Math.floor(rng() * 4)) as Face;
    else face = rng() < 0.5 ? WHITE : RED;
    for (const im of images) faces[im.at] = im.face(face);
  }
  return faces as Design;
}

/** Enough split faces and enough variety to be worth copying. */
function interesting(design: Design, size: number) {
  const split = design.filter((f) => f >= 2).length;
  return split >= size && new Set(design).size >= Math.min(3, size);
}

/** A design to copy that isn't the same as `previous`. */
export function makeDesign(size: number, rng: Rng = Math.random, previous?: Design): Design {
  let design = randomDesign(size, rng);
  for (let tries = 0; tries < 40; tries++) {
    if (interesting(design, size) && !(previous && sameDesign(design, previous))) break;
    design = randomDesign(size, rng);
  }
  return design;
}
