// World data is independent of Three.js, the asset pack, and the transport.
export const CHUNK_SIZE = 24;
export const WORLD_MIN = -64;
export const WORLD_MAX = 63;
export const REVISION = 'ash-road-1';
export const LANDMARKS = [
  {name: 'South gate', x: 12, z: 14},
  {name: 'Old kiln', x: 12, z: 110},
  {name: 'Far watch', x: 492, z: -370},
];
export const chunkKey = (x, z) => `${x},${z}`;
export const chunkAt = (x, z) => [Math.floor(x / CHUNK_SIZE), Math.floor(z / CHUNK_SIZE)];
export const inWorld = (x, z) => x >= WORLD_MIN && z >= WORLD_MIN && x <= WORLD_MAX && z <= WORLD_MAX;
export function hash(x, z, salt = 0) {
  let n = Math.imul(x ^ 0x45d9f3b, 1597334677) ^ Math.imul(z ^ salt, 3812015801);
  n = Math.imul(n ^ (n >>> 16), 2246822519);
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
}
const mod = (a, b) => ((a % b) + b) % b;
export function roadWobble(z) {
  const distance = Math.abs(mod(z - 9 + 48, 96) - 48);
  return Math.sin(z / 21) * 1.4 * Math.max(0, Math.min(1, (distance - 13) / 12));
}
export function roadCenterX(x, z) {return 12 + Math.round((x - 12) / 96) * 96 + roadWobble(z);}
export function roadDistance(x, z) {
  // Continuous world-coordinate functions: neighboring chunks agree at seams.
  const a = Math.abs(mod(x - 12 + 48 - roadWobble(z), 96) - 48);
  const b = Math.abs(mod(z - 12 + 48, 96) - 48);
  return Math.min(a, b);
}
export function groundHeight(x, z) {
  const offRoad = Math.min(1, Math.max(0, (roadDistance(x, z) - 3) / 8));
  const siteDistance = Math.max(Math.abs(mod(x - 12 + 48, 96) - 48) - 10, Math.abs(mod(z - 9 + 48, 96) - 48) - 9, 0);
  const flatten = Math.min(1, siteDistance / 3);
  return flatten * offRoad * (.14 + .22 * Math.sin(x / 9) * Math.cos(z / 13));
}
export function generateChunk(cx, cz) {
  if (!inWorld(cx, cz)) throw new RangeError('Chunk outside world');
  const site = mod(cx, 4) === 0 && mod(cz, 4) === 0;
  const objects = [], colliders = [];
  const add = (kind, x, z, scale = 1, rotation = 0) => {
    const object = {kind, x, z, scale, rotation};
    objects.push(object);
    return object;
  };
  const x0 = cx * CHUNK_SIZE, z0 = cz * CHUNK_SIZE;
  // Place trees on a sparse, jittered global grid, with open paths and courtyards.
  for (let gx = 0; gx < 6; gx++) for (let gz = 0; gz < 6; gz++) {
    const x = x0 + (gx + .2 + .6 * hash(cx * 6 + gx, cz * 6 + gz, 21)) * 4;
    const z = z0 + (gz + .2 + .6 * hash(cx * 6 + gx, cz * 6 + gz, 32)) * 4;
    const n = hash(cx * 6 + gx, cz * 6 + gz, 83);
    if (roadDistance(x, z) < 4.3 || (site && x > x0 + 2 && x < x0 + 22 && z < z0 + 20)) continue;
    if (n < .52) {
      const scale = .65 + hash(gx + cx * 6, gz + cz * 6, 52) * .6;
      add('pine', x, z, scale, n * 12);
      colliders.push({x, z, radius: .38 * scale});
    } else if (n < .7) {
      const scale = .5 + n;
      add('rock', x, z, scale, n * 12);
      colliders.push({x, z, radius: .58 * scale});
    } else add('grass', x, z, .7 + n, n * 15);
  }
  if (site) {
    // Same room-library pieces, arranged as an open-air checkpoint.
    for (const dx of [-6, -2, 2, 6]) for (const dz of [-2, 2, 6])
      add('floor_tile_large', x0 + 12 + dx, z0 + 8 + dz, 1);
    for (const dx of [-8, -4, 4, 8]) {
      add(Math.abs(dx) === 8 ? 'wall_broken' : 'wall_cracked', x0 + 12 + dx, z0 + 4, 1);
      colliders.push({x: x0 + 12 + dx, z: z0 + 4, halfX: 2, halfZ: .6});
    }
    add('gate_lintel', x0 + 12, z0 + 4, 1);
    for (const dx of [-2.6, 2.6]) {
      add('pillar_decorated', x0 + 12 + dx, z0 + 4, .9);
      colliders.push({x: x0 + 12 + dx, z: z0 + 4, halfX: .8, halfZ: .7});
    }
    for (const dx of [-8, 8]) {
      add('pillar_decorated', x0 + 12 + dx, z0 + 9, .65);
      colliders.push({x: x0 + 12 + dx, z: z0 + 9, radius: .7});
    }
    add('banner_patternA_red', x0 + 8, z0 + 4.1, .78);
    add('barrel_large_decorated', x0 + 5.6, z0 + 12, .55);
    add('chest', x0 + 18.5, z0 + 11, .9, -.15);
    colliders.push({x: x0 + 5.6, z: z0 + 12, radius: .6}, {x: x0 + 18.5, z: z0 + 11.5, radius: .9});
    add('brazier', x0 + 9.3, z0 + 7, 1);
    add('brazier', x0 + 14.7, z0 + 7, 1);
    for (const dx of [-2.7, 2.7]) colliders.push({x: x0 + 12 + dx, z: z0 + 7, radius: .45});
  }
  return {revision: REVISION, cx, cz, site, objects, colliders};
}

export function validateChunk(value, cx, cz) {
  if (!value || value.revision !== REVISION || value.cx !== cx || value.cz !== cz ||
      !Array.isArray(value.objects) || value.objects.length > 500 || !Array.isArray(value.colliders) || value.colliders.length > 500)
    throw new Error('Invalid chunk descriptor');
  const kinds = new Set(['pine','rock','grass','brazier','gate_lintel','floor_tile_large','wall_broken','wall_cracked','pillar_decorated','banner_patternA_red','barrel_large_decorated','chest']);
  const near = item => Number.isFinite(item.x) && Number.isFinite(item.z) && Math.abs(item.x - cx * CHUNK_SIZE - 12) <= 14 && Math.abs(item.z - cz * CHUNK_SIZE - 12) <= 14;
  if (value.objects.some(o => !near(o) || !kinds.has(o.kind) || !Number.isFinite(o.scale) || o.scale <= 0 || o.scale > 4 || !Number.isFinite(o.rotation))) throw new Error('Invalid object');
  if (value.colliders.some(o => !near(o) || !(Number.isFinite(o.radius) && o.radius > 0 && o.radius < 4 || Number.isFinite(o.halfX) && Number.isFinite(o.halfZ) && o.halfX > 0 && o.halfX < 4 && o.halfZ > 0 && o.halfZ < 4))) throw new Error('Invalid collision shape');
  return value;
}

// Real asynchronous, on-demand generation; no world-wide map is prebuilt.
// Delay is optional simulation, not a measurement of a backend/network.
export function localProvider(delay = () => 35) {
  return (cx, cz, {signal}) => {
    const milliseconds = delay();
    if (milliseconds <= 0) return Promise.resolve().then(() => {
      if (signal.aborted) throw new DOMException('Cancelled', 'AbortError');
      return generateChunk(cx, cz);
    });
    return new Promise((resolve, reject) => {
    const abort = () => {clearTimeout(timer); reject(new DOMException('Cancelled', 'AbortError'));};
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort);
      if (signal.aborted) return abort();
      try {resolve(generateChunk(cx, cz));} catch (error) {reject(error);}
    }, milliseconds);
    if (signal.aborted) abort(); else signal.addEventListener('abort', abort, {once: true});
    });
  };
}

// Hosting adapter: same consumer, explicit revision, per-chunk HTTP JSON.
// The delivered standalone demonstration uses localProvider, not this adapter.
export function httpProvider(baseURL, fetcher = globalThis.fetch) {
  return async (cx, cz, {signal}) => {
    const url = `${baseURL.replace(/\/$/, '')}/${REVISION}/${cx}/${cz}.json`;
    const response = await fetcher(url, {signal, cache: 'default'});
    if (!response.ok) throw new Error(`Chunk request failed (${response.status})`);
    return validateChunk(await response.json(), cx, cz);
  };
}

export class ChunkStream {
  constructor({provider, mount = () => {}, unmount = () => {}, changed = () => {}, concurrency = 2, cacheLimit = 24}) {
    this.provider = provider; this.mount = mount; this.unmount = unmount; this.changed = changed;
    this.concurrency = concurrency; this.cacheLimit = cacheLimit;
    this.active = new Map(); this.cache = new Map(); this.pending = new Map(); this.wanted = new Map(); this.errors = new Map();
    this.stats = {generated: 0, mounted: 0, retired: 0, cacheHits: 0, bytes: 0, cancelled: 0};
    this.disposed = false;
  }
  focus(x, z) {
    if (this.disposed) return;
    const [cx, cz] = chunkAt(x, z), next = new Map();
    const neighbors = [];
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (inWorld(cx + dx, cz + dz)) neighbors.push([cx + dx, cz + dz, dx * dx + dz * dz]);
    neighbors.sort((a, b) => a[2] - b[2]);
    for (const [a, b] of neighbors) next.set(chunkKey(a, b), [a, b]);
    this.wanted = next;
    for (const [key, record] of this.active) if (!next.has(key)) {this.unmount(record.handle, record.data); this.active.delete(key); this.stats.retired++;}
    for (const [key, pending] of this.pending) if (!next.has(key) && !pending.signal.aborted) {pending.abort(); this.stats.cancelled++;}
    for (const key of this.errors.keys()) if (!next.has(key)) this.errors.delete(key);
    for (const key of next.keys()) if (!this.active.has(key) && this.cache.has(key)) {this.stats.cacheHits++; this.activate(key, this.cache.get(key));}
    this.pump(); this.changed(this);
  }
  activate(key, data) {
    const handle = this.mount(data);
    this.active.set(key, {data, handle}); this.stats.mounted++;
    this.cache.delete(key); this.cache.set(key, data); this.trim();
  }
  trim() {
    for (const key of this.cache.keys()) {if (this.cache.size <= this.cacheLimit) break; if (!this.active.has(key)) this.cache.delete(key);}
  }
  pump() {
    if (this.disposed) return;
    for (const [key, [cx, cz]] of this.wanted) {
      if (this.pending.size >= this.concurrency) break;
      if (this.active.has(key) || this.pending.has(key) || this.errors.has(key)) continue;
      const controller = new AbortController(); this.pending.set(key, controller);
      Promise.resolve().then(() => this.provider(cx, cz, {signal: controller.signal})).then(data => {
        if (this.disposed || controller.signal.aborted || !this.wanted.has(key)) return;
        validateChunk(data, cx, cz);
        this.stats.generated++; this.stats.bytes += new TextEncoder().encode(JSON.stringify(data)).length;
        this.cache.set(key, data); this.activate(key, data);
      }).catch(error => {
        if (!this.disposed && !controller.signal.aborted && error.name !== 'AbortError') this.errors.set(key, error.message);
      }).finally(() => {
        this.pending.delete(key); this.trim(); this.pump(); if (!this.disposed) this.changed(this);
      });
    }
  }
  has(x, z) {return this.active.has(chunkKey(...chunkAt(x, z)));}
  blocked(x, z, radius = .35) {
    // Test neighbors too: colliders may overlap a chunk edge.
    if (!this.has(x, z)) return true;
    for (const {data} of this.active.values()) for (const c of data.colliders) {
      if (c.radius && Math.hypot(x - c.x, z - c.z) < c.radius + radius) return true;
      if (c.halfX && Math.abs(x - c.x) < c.halfX + radius && Math.abs(z - c.z) < c.halfZ + radius) return true;
    }
    return false;
  }
  retry() {this.errors.clear(); this.pump(); this.changed(this);}
  async idle() {while (this.pending.size) await new Promise(resolve => setTimeout(resolve, 2));}
  dispose() {
    this.disposed = true;
    for (const controller of this.pending.values()) controller.abort();
    for (const {handle, data} of this.active.values()) this.unmount(handle, data);
    this.active.clear(); this.cache.clear(); this.wanted.clear(); this.errors.clear();
  }
}
