// The viewer supports this small, explicit subset of LPC Revised's animation layout.
export const CELL = 64;
export const ANCHOR = Object.freeze([32, 63]);
export const DIRECTIONS = Object.freeze(['north', 'west', 'south', 'east']);
export const CLIPS = Object.freeze({idle: 3, walk: 8, run: 8});
export const RIGS = Object.freeze(['masculine', 'feminine', 'any']);
export const SLOTS = Object.freeze(['full', 'hair', 'torso', 'outer', 'legs', 'feet']);
export const MAX_PNG_BYTES = 1024 * 1024;
export const MAX_PACK_BYTES = 2 * 1024 * 1024;
export const LICENSE_URLS = Object.freeze({'OGA-BY-3.0':'https://static.opengameart.org/OGA-BY-3.0.txt',
  'CC0-1.0':'https://creativecommons.org/publicdomain/zero/1.0/',
  'CC-BY-4.0':'https://creativecommons.org/licenses/by/4.0/'});

export function shortText(value, fallback = '', max = 160) {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value !== 'string' || value.length > max) throw new Error(`Text must be at most ${max} characters.`);
  return value.trim() || fallback;
}

export function validatePng(bytes, clip) {
  if (!Object.hasOwn(CLIPS, clip)) throw new Error('Choose Idle, Walk or Run.');
  if (!(bytes instanceof Uint8Array) || bytes.length > MAX_PNG_BYTES || bytes.length < 33)
    throw new Error('Choose a PNG file smaller than 1 MiB.');
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (!signature.every((v, i) => bytes[i] === v)) throw new Error('The file must be a PNG, not SVG, JPEG or executable content.');
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (dv.getUint32(8) !== 13 || String.fromCharCode(...bytes.slice(12, 16)) !== 'IHDR') throw new Error('Invalid PNG header.');
  const width = dv.getUint32(16), height = dv.getUint32(20);
  if (width !== CLIPS[clip] * CELL || height !== DIRECTIONS.length * CELL)
    throw new Error(`${clip}: expected ${CLIPS[clip] * CELL} × 256 pixels (64 px cells, rows N / W / S / E); received ${width} × ${height}.`);
  return {width, height};
}

export function pngDataBytes(value, clip) {
  if (typeof value !== 'string' || value.length > MAX_PNG_BYTES * 1.4 || !/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(value))
    throw new Error('Pack images must be embedded PNGs. Remote URLs are not loaded.');
  let raw;
  try { raw = atob(value.slice('data:image/png;base64,'.length)); }
  catch { throw new Error('Invalid PNG encoding.'); }
  const bytes = Uint8Array.from(raw, c => c.charCodeAt(0));
  validatePng(bytes, clip);
  return bytes;
}

export function compatible(asset, rig) {
  return asset.rig === 'any' || asset.rig === rig;
}

export function commonClips(assets) {
  return Object.keys(CLIPS).filter(clip => assets.length && assets.every(a => Object.hasOwn(a.clips, clip)));
}

export function validatePack(pack) {
  if (!pack || typeof pack !== 'object' || pack.format !== 'lpc-viewer-character-v1' ||
      pack.cellSize !== CELL || JSON.stringify(pack.anchor) !== JSON.stringify(ANCHOR) || JSON.stringify(pack.directions) !== JSON.stringify(DIRECTIONS) ||
      !RIGS.includes(pack.rig)) throw new Error('This is not a compatible LPC viewer character pack.');
  if (!pack.clips || typeof pack.clips !== 'object' || Array.isArray(pack.clips)) throw new Error('The pack has no animation sheets.');
  const names = Object.keys(pack.clips);
  if (!names.length || names.length > 3) throw new Error('A pack must contain one to three supported animations.');
  const clips = {};
  for (const clip of names) {
    if (!Object.hasOwn(CLIPS, clip)) throw new Error(`Unsupported animation: ${clip}`);
    pngDataBytes(pack.clips[clip], clip);
    clips[clip] = pack.clips[clip];
  }
  if (!Array.isArray(pack.credits) || pack.credits.length > 64) throw new Error('A pack requires a credits list (up to 64 entries).');
  const credits = pack.credits.map(c => {
    if (!c || typeof c !== 'object' || !Array.isArray(c.authors) || c.authors.length > 12) throw new Error('Invalid asset credit.');
    const source = shortText(c.source, '', 2048);
    if (source && !/^https?:\/\//i.test(source)) throw new Error('Credit links must use HTTP or HTTPS.');
    const license=shortText(c.license, 'Unspecified');
    const licenseUrl=shortText(c.licenseUrl, LICENSE_URLS[license]||'', 2048);
    if(licenseUrl&&!/^https?:\/\//i.test(licenseUrl))throw new Error('License links must use HTTP or HTTPS.');
    return {asset: shortText(c.asset, 'Imported art'), authors: c.authors.map(x => shortText(x, 'Unspecified')),
      license, licenseUrl, source};
  });
  return {format: pack.format, name: shortText(pack.name, 'Imported character'), rig: pack.rig,
    cellSize: CELL, anchor: [...ANCHOR], directions: [...DIRECTIONS], clips, credits,
    changes:shortText(pack.changes,'Composited into aligned animation sheets.',500)};
}
