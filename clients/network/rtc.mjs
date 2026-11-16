// SDP is authenticated by the destination nexus. DTLS binds the resulting
// channel to that SDP fingerprint; channel messages cannot choose their sender.
import {LIMITS} from './rules.mjs';
import {sessionId} from './home.mjs';
const iceComplete=pc=>pc.iceGatheringState==='complete'?Promise.resolve():new Promise((resolve,reject)=>{
 const timer=setTimeout(()=>{pc.removeEventListener('icegatheringstatechange',check);reject(Error('ICE gathering timed out'));},12000);
 function check(){if(pc.iceGatheringState==='complete'){clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',check);resolve();}}
 pc.addEventListener('icegatheringstatechange',check);check();
});
export class PeerLinks {
 constructor(gateway,{configuration={iceServers:[]},onMessage=()=>{},onChange=()=>{},onError=()=>{}}={}){
  this.gateway=gateway;this.configuration=configuration;this.onMessage=onMessage;this.onChange=onChange;this.onError=onError;this.peers=new Map();this.epoch=null;this.room=null;this.signals=new Set();this.signalWork=Promise.resolve();this.closed=false;this.heartbeatAt=null;this.diagnostics={retiredConnections:0,obsoleteSignals:0};
  this.unsubscribe=gateway.subscribe(state=>this.observe(state));
 }
 observe(home){
  if(this.closed)return;
  if(!home.room?.lease||home.room.world.version!==LIMITS.version||home.room.world.map!==LIMITS.map){this.closePeers();this.room=null;this.epoch=null;return;}
  const room=home.room,epoch=room.world.epoch;
  const context=home.host+'/'+home.session;
  if(this.epoch!==epoch||this.context!==context){this.closePeers();this.signals.clear();this.epoch=epoch;this.context=context;}
  this.room=room;this.our=home.our;this.session=home.session;this.holder=room.lease.holder;
  for(const [who,peer]of this.peers)if(room.world.players[who]?.session!==peer.session){this.retire(peer);this.peers.delete(who);}
  for(const signal of home.signals){const key=signal.connection+signal.type;if(this.signals.has(key))continue;this.signals.add(key);if(this.signals.size>128)this.signals.delete(this.signals.values().next().value);
   this.signalWork=this.signalWork.then(async()=>{try{await this.receiveSignal(signal);}catch(e){if(signal.epoch!==this.epoch||this.closed)this.diagnostics.obsoleteSignals++;else this.onError(e);}finally{await this.gateway.consume([signal]);}}).catch(this.onError);
  }
 }
 async connect({force=false}={}){
  if(!this.room?.lease)throw Error('No simulator lease');
  if(this.our===this.holder)return;
  const existing=this.peers.get(this.holder);
  if(existing&&!force&&!existing.retired){
   const transportAlive=!['closed','failed','disconnected'].includes(existing.pc.connectionState);
   const channelAlive=!['closed','closing'].includes(existing.channel?.readyState);
   // A connected RTCPeerConnection can outlive its data channel. Conversely,
   // an unanswered offer can remain "new"/"connecting" indefinitely.
   if(transportAlive&&channelAlive&&(existing.ready||performance.now()-existing.started<30000))return;
  }
  if(existing){this.retire(existing);this.peers.delete(this.holder);}
  const session=this.room.world.players[this.holder]?.session;if(!session)throw Error('Simulator not admitted');
  const peer=this.create(this.holder,session,sessionId());this.attach(peer,peer.pc.createDataChannel('dungeons-live-v2',{ordered:true}));
  await peer.pc.setLocalDescription(await peer.pc.createOffer());await iceComplete(peer.pc);await this.signal(peer,'offer');
 }
 create(who,session,connection){
  if(this.peers.size>=LIMITS.players)throw Error('Peer budget');
  this.retire(this.peers.get(who));const peer={who,session,connection,epoch:this.epoch,pc:new RTCPeerConnection(this.configuration),ready:false,started:performance.now(),lastReceived:performance.now(),lastPing:0};
  this.peers.set(who,peer);
  peer.pc.ondatachannel=event=>{if(peer.channel){event.channel.close();return;}this.attach(peer,event.channel);};
  peer.pc.onconnectionstatechange=()=>{if(peer.retired)return;if(['closed','failed','disconnected'].includes(peer.pc.connectionState)){peer.ready=false;this.onChange(peer);} };
  return peer;
 }
 async signal(peer,type){
  if(peer.retired||peer.epoch!==this.epoch){this.diagnostics.obsoleteSignals++;return;}
  const result=await this.gateway.request('signal',{epoch:peer.epoch,to:peer.who,targetSession:peer.session,connection:peer.connection,type,sdp:peer.pc.localDescription.sdp});
  if(!result.ok){if(peer.retired||(result.room&&result.room.world.epoch!==peer.epoch)){this.diagnostics.obsoleteSignals++;return;}throw Error('Signaling rejected: '+result.reason);}
 }
 async receiveSignal(s){
  if(!this.room||s.epoch!==this.epoch||s.targetSession!==this.session)return;
  if(this.room.world.players[s.from]?.session!==s.session)throw Error('Signal source is not an admitted session');
  if(this.our!==this.holder&&s.from!==this.holder)throw Error('Signal is not a simulator link');
  if(s.type==='offer'){
   if(this.our!==this.holder)throw Error('Only simulator accepts offers');
   let peer=this.peers.get(s.from);if(peer?.connection===s.connection)return;
   peer=this.create(s.from,s.session,s.connection);await peer.pc.setRemoteDescription({type:'offer',sdp:s.sdp});await peer.pc.setLocalDescription(await peer.pc.createAnswer());await iceComplete(peer.pc);await this.signal(peer,'answer');
  }else if(s.type==='answer'){
   const peer=this.peers.get(s.from);if(!peer||peer.connection!==s.connection||peer.session!==s.session)return;
   if(peer.pc.signalingState==='stable')return;
   await peer.pc.setRemoteDescription({type:'answer',sdp:s.sdp});
  }else throw Error('Unknown signal');
 }
 attach(peer,channel){
  peer.channel=channel;channel.binaryType='arraybuffer';channel.bufferedAmountLowThreshold=16384;
  channel.onopen=()=>this.raw(peer,{type:'hello',epoch:peer.epoch,ship:this.our,session:this.session,connection:peer.connection});
  channel.onclose=()=>{peer.ready=false;if(!peer.retired)this.onChange(peer);};channel.onerror=()=>{if(!peer.retired)this.onError(Error('Data channel error for '+peer.who));};
  channel.onmessage=event=>{
   if(this.peers.get(peer.who)!==peer)return;
   try{
    if(typeof event.data!=='string'||event.data.length>65536)throw Error('Live message size/type');
    const value=JSON.parse(event.data);if(value.version!==LIMITS.version||value.map!==LIMITS.map)throw Error('Peer client update required');if(value.epoch!==this.epoch||peer.epoch!==this.epoch)return;
    if(value.type==='hello'){
     if(value.ship!==peer.who||value.session!==peer.session||value.connection!==peer.connection)throw Error('Data channel identity mismatch');
     peer.lastReceived=performance.now();peer.ready=true;peer.setupMs=performance.now()-peer.started;this.onChange(peer);return;
    }
    if(!peer.ready)throw Error('Live message before identity binding');
    peer.lastReceived=performance.now();
    if(value.type==='ping'){this.raw(peer,{type:'pong',epoch:peer.epoch});return;}
    if(value.type==='pong')return;
    this.onMessage(peer.who,value);
   }catch(error){peer.pc.close();peer.ready=false;this.onError(error);}
  };
 }
 raw(peer,value){if(peer.channel?.readyState!=='open')return false;if(peer.channel.bufferedAmount>LIMITS.bufferedBytes)return false;peer.channel.send(JSON.stringify({...value,version:LIMITS.version,map:LIMITS.map}));return true;}
 send(who,value){const peer=this.peers.get(who);return !!peer?.ready&&this.raw(peer,{...value,epoch:this.epoch});}
 connected(){return [...this.peers.values()].filter(p=>p.ready&&p.channel?.readyState==='open'&&!p.retired).map(p=>p.who);}
 retire(peer){if(!peer||peer.retired)return;peer.retired=true;peer.ready=false;this.diagnostics.retiredConnections++;peer.pc.close();}
 closePeers(){for(const peer of this.peers.values())this.retire(peer);this.peers.clear();}
 close(){this.closed=true;this.unsubscribe();this.closePeers();}
 heartbeat(now=performance.now()){
  const resumed=this.heartbeatAt!==null&&now-this.heartbeatAt>15000;this.heartbeatAt=now;
  for(const peer of this.peers.values()){
   if(!peer.ready||peer.retired)continue;
   if(resumed){peer.lastReceived=now;peer.lastPing=0;}
   // A host retains quiet participants: phone background suspension is not a
   // departure. An executing participant can detect a silent host channel.
   if(this.our!==this.holder&&now-peer.lastReceived>15000){this.retire(peer);this.peers.delete(peer.who);this.onChange(peer);continue;}
   if(now-peer.lastPing>=5000){peer.lastPing=now;this.raw(peer,{type:'ping',epoch:peer.epoch});}
  }
 }
 async stats(){const rows=[];for(const peer of this.peers.values()){let selected;for(const item of (await peer.pc.getStats()).values())if(item.type==='transport'&&item.selectedCandidatePairId)selected=item.selectedCandidatePairId;
  const stats=await peer.pc.getStats(),pair=stats.get(selected);rows.push({ship:peer.who,state:peer.pc.connectionState,setupMs:peer.setupMs,buffered:peer.channel?.bufferedAmount||0,localCandidate:stats.get(pair?.localCandidateId)?.candidateType,remoteCandidate:stats.get(pair?.remoteCandidateId)?.candidateType});}return rows;}
}
