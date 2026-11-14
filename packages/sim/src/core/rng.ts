// xoshiro128** con una secuencia independiente por sistema (ADR 0002).

export type RngStream = {
  readonly state: Uint32Array;
  /** Entero sin signo de 32 bits. */
  nextU32(): number;
  /** Float en [0, 1). */
  nextFloat(): number;
  /** Entero en [0, n). n > 0. */
  nextInt(n: number): number;
};

export type Rng = {
  /** Secuencia del sistema `name`; se crea la primera vez y se reutiliza. */
  for(name: string): RngStream;
};

/** Estados por nombre de secuencia; vive en el World y se serializa. */
export type RngStates = Map<string, Uint32Array>;

const rotl = (x: number, k: number): number => (x << k) | (x >>> (32 - k));

export function xoshiroNext(s: Uint32Array): number {
  const s0 = s[0] ?? 0;
  const s1 = s[1] ?? 0;
  const s2 = s[2] ?? 0;
  const s3 = s[3] ?? 0;
  const result = Math.imul(rotl(Math.imul(s1, 5), 7), 9) >>> 0;
  const t = s1 << 9;
  const n2 = s2 ^ s0;
  const n3 = s3 ^ s1;
  s[1] = s1 ^ n2;
  s[0] = s0 ^ n3;
  s[2] = n2 ^ t;
  s[3] = rotl(n3, 11);
  return result;
}

export function fnv1a32(bytes: Uint8Array): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    h = Math.imul(h ^ (bytes[i] ?? 0), 0x01000193);
  }
  return h >>> 0;
}

/** Bytes ASCII de un nombre de secuencia. */
export function asciiBytes(name: string): Uint8Array {
  const out = new Uint8Array(name.length);
  for (let i = 0; i < name.length; i++) {
    const c = name.charCodeAt(i);
    if (c > 0x7f) throw new Error(`nombre de secuencia no ASCII: ${name}`);
    out[i] = c;
  }
  return out;
}

/** Siembra 4 palabras con splitmix32(seed ^ fnv1a32(name)). */
export function seedStream(seed: number, name: string): Uint32Array {
  let x = (seed ^ fnv1a32(asciiBytes(name))) >>> 0;
  const s = new Uint32Array(4);
  for (let i = 0; i < 4; i++) {
    x = (x + 0x9e3779b9) >>> 0;
    let z = x;
    z = Math.imul(z ^ (z >>> 16), 0x21f0aaad);
    z = Math.imul(z ^ (z >>> 15), 0x735a2d97);
    s[i] = (z ^ (z >>> 15)) >>> 0;
  }
  if (((s[0] ?? 0) | (s[1] ?? 0) | (s[2] ?? 0) | (s[3] ?? 0)) === 0) s[0] = 1; // xoshiro no admite estado nulo
  return s;
}

function makeStream(state: Uint32Array): RngStream {
  return {
    state,
    nextU32: () => xoshiroNext(state),
    nextFloat: () => xoshiroNext(state) / 0x100000000,
    nextInt: (n) => Math.floor((xoshiroNext(state) / 0x100000000) * n),
  };
}

/** Rng ligado a los estados del World: las tiradas mutan `states` in place. */
export function createRng(seed: number, states: RngStates): Rng {
  const streams = new Map<string, RngStream>();
  return {
    for(name) {
      let stream = streams.get(name);
      if (stream === undefined) {
        let state = states.get(name);
        if (state === undefined) {
          state = seedStream(seed, name);
          states.set(name, state);
        }
        stream = makeStream(state);
        streams.set(name, stream);
      }
      return stream;
    },
  };
}
