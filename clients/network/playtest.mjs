// Public STUN is opt-in. It discovers an address; it carries no game or asset bytes.
export function connectionSettings(search='') {
 const mode=new URLSearchParams(search).get('ice')==='stun'?'stun':'local';
 return {mode,rtc:{iceServers:mode==='stun'?[{urls:'stun:stun.cloudflare.com:3478'}]:[]}};
}
const number=value=>Number.isFinite(value)?value:null;
const ship=value=>typeof value==='string'&&/^~[a-z-]{3,56}$/.test(value)?value:null;
export function worldFromSearch(search='') { return ship(new URLSearchParams(search).get('world')); }
const fields=(rows,keys)=>Array.isArray(rows)?rows.slice(-10000).map(row=>Object.fromEntries(keys.map(key=>[key,number(row[key])]))):[];
export function playtestReport(client,connections,art,mode) {
 const m=client.metrics||{};
 return {schema:1,recordedAt:new Date().toISOString(),iceMode:mode==='stun'?'stun':'local',home:ship(client.home?.our),world:ship(client.home?.host),
  liveTick:number(client.state?.tick),committedTick:number(client.simulator?.committed.tick??client.committedTick??client.home?.room?.world?.tick),homeRevision:number(client.home?.replica?.revision),
  live:(m.live||[]).slice(-10000).map(r=>({ms:number(r.ms),epoch:number(r.epoch),seq:number(r.seq),accepted:r.accepted===true,transport:r.transport==='webrtc'?'webrtc':'local-simulator',reason:typeof r.reason==='string'&&/^[a-z-]{1,64}$/.test(r.reason)?r.reason:'other'})),
  fanout:fields(m.fanout,['ms','epoch','seq','participants']),checkpoints:fields(m.commits,['ms','baseTick','tick','inputs']),
  corrections:number(m.corrections),rollbacks:fields(m.rollbacks,['fromEpoch','toEpoch','fromTick','toTick','inputs']),unsavedHigh:number(m.queueHigh),failureCount:(m.failures||[]).length,
  connections:(connections||[]).map(r=>({ship:ship(r.ship),state:['new','connecting','connected','disconnected','failed','closed'].includes(r.state)?r.state:'unknown',setupMs:number(r.setupMs),buffered:number(r.buffered),localCandidate:['host','srflx','prflx','relay'].includes(r.localCandidate)?r.localCandidate:null,remoteCandidate:['host','srflx','prflx','relay'].includes(r.remoteCandidate)?r.remoteCandidate:null})),
  art:{active:number(art.queue?.active),queued:number(art.queue?.tasks?.size),high:number(art.queue?.high),canceled:number(art.queue?.canceled),failureCount:art.errors?.length??0},
  boundary:'Browser observations; live outcomes are provisional. No SDP, ICE credentials, cookies, IP addresses or session identifiers are exported.'};
}
