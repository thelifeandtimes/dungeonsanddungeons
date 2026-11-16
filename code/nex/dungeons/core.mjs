export function blocked(zone, x, y) {
  return zone === 'outdoor'
    ? x <= 0 || y <= 0 || x >= 11 || y >= 9 || (x >= 5 && x <= 7 && y === 4) || (x >= 4 && x <= 6 && y === 2)
    : x <= 0 || y <= 0 || x >= 7 || y >= 7 || (x >= 3 && x <= 4 && y === 3);
}
export function nextCommand(snapshot, op, dir = '') {
  const s = snapshot ?? {epoch: 0, seq: 0, revision: 0};
  return {op, dir, epoch: op === 'admit' ? s.epoch + 1 : s.epoch,
    seq: op === 'admit' ? 1 : s.seq + 1, expected: s.revision};
}
export async function digest(bytes) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))]
    .map(x => x.toString(16).padStart(2, '0')).join('');
}
export async function validateBytes(bytes, spec, atlas) {
  if (bytes.byteLength !== spec.bytes || bytes.byteLength > 1048576) throw Error('Asset size mismatch');
  if (await digest(bytes) !== spec.sha256) throw Error('Asset digest mismatch');
  const a = new Uint8Array(bytes), v = new DataView(bytes);
  if (a.length < 24 || a.slice(0,8).join(',') !== '137,80,78,71,13,10,26,10' || v.getUint32(16) !== atlas.width || v.getUint32(20) !== atlas.height)
    throw Error('Invalid atlas dimensions or format');
  return bytes;
}

// Bounded scheduling is independent of rendering and game commands.
export class AssetQueue {
  constructor(fetcher, {concurrency=2, maxQueued=4, maxBytes=2097152}={}) {
    this.fetcher=fetcher; this.concurrency=concurrency;this.maxQueued=maxQueued;this.maxBytes=maxBytes;
    this.tasks=new Map();this.active=0;this.bytes=0;this.high=0;this.canceled=0;
  }
  request(key, size, priority=0) {
    const old=this.tasks.get(key);
    if(old){old.priority=Math.min(old.priority,priority);return old.promise;}
    if(size>this.maxBytes || this.tasks.size-this.active>=this.maxQueued) return Promise.reject(Error('Asset queue full'));
    const task={key,size,priority,controller:new AbortController(),started:false};
    task.promise=new Promise((resolve,reject)=>Object.assign(task,{resolve,reject}));
    this.tasks.set(key,task);this.pump();return task.promise;
  }
  cancelExcept(keys) {
    for(const [key,t] of this.tasks) if(!keys.has(key)) {
      t.controller.abort();this.canceled++;
      if(!t.started){this.tasks.delete(key);t.reject(new DOMException('Canceled','AbortError'));}
    }
    this.pump();
  }
  pump() {
    for(const t of [...this.tasks.values()].filter(x=>!x.started).sort((a,b)=>a.priority-b.priority)) {
      if(this.active>=this.concurrency || this.bytes+t.size>this.maxBytes) break;
      t.started=true;this.active++;this.bytes+=t.size;this.high=Math.max(this.high,this.active);
      Promise.resolve().then(()=>this.fetcher(t.key,t.controller.signal)).then(t.resolve,t.reject).finally(()=>{
        this.tasks.delete(t.key);this.active--;this.bytes-=t.size;this.pump();
      });
    }
  }
}
