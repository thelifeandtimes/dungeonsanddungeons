import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PeerLinks} from '../clients/network/rtc.mjs';
const session='a'.repeat(32),remote='b'.repeat(32);
class Connection {
 constructor(){this.connectionState='new';this.iceGatheringState='complete';}
 createDataChannel(){return{readyState:'connecting',bufferedAmount:0,send(){},close(){this.readyState='closed';}};}
 async createOffer(){return{type:'offer',sdp:'test-offer'};}
 async setLocalDescription(description){this.localDescription=description;}
 close(){this.connectionState='closed';this.onconnectionstatechange?.();}
}
function setup(){
 const errors=[],messages=[],sent=[];const gateway={subscribe(){return()=>{};}};
 globalThis.RTCPeerConnection=Connection;
 const links=new PeerLinks(gateway,{onError:e=>errors.push(e.message),onMessage:(who,message)=>messages.push({who,message})});
 links.epoch=4;links.our='~zod';links.session=session;
 const peer=links.create('~bud',remote,'c'.repeat(32));
 const channel={readyState:'open',bufferedAmount:0,send:s=>sent.push(JSON.parse(s)),close(){}};links.attach(peer,channel);
 const send=value=>channel.onmessage({data:JSON.stringify({version:2,map:2,epoch:4,...value})});
 const hello=()=>send({type:'hello',ship:'~bud',session:remote,connection:peer.connection});
 return{links,peer,channel,send,hello,errors,messages,sent};
}
test('RTC sender identity comes from authenticated peer, not message fields',()=>{
 const t=setup();t.hello();t.send({type:'input',ship:'~nec',seq:1});assert.equal(t.messages[0].who,'~bud');t.links.close();
});
test('a closed data channel reconnects even while its peer connection says connected',async()=>{
 const t=setup();t.hello();t.peer.pc.connectionState='connected';t.channel.readyState='closed';t.channel.onclose();
 t.links.holder='~bud';t.links.room={lease:{holder:'~bud'},world:{players:{'~bud':{session:remote}}}};
 t.links.gateway.request=async()=>({ok:true});
 await t.links.connect();assert.notEqual(t.links.peers.get('~bud'),t.peer);assert.equal(t.peer.retired,true);t.links.close();
});
test('a stalled negotiation is replaced after its bounded connection deadline',async()=>{
 const t=setup();t.peer.pc.connectionState='connecting';t.peer.started=performance.now()-60000;
 t.links.holder='~bud';t.links.room={lease:{holder:'~bud'},world:{players:{'~bud':{session:remote}}}};
 t.links.gateway.request=async()=>({ok:true});
 await t.links.connect();assert.notEqual(t.links.peers.get('~bud'),t.peer);t.links.close();
});
test('a healthy authenticated connection is retained on ordinary reconnection checks',async()=>{
 const t=setup();t.hello();t.peer.pc.connectionState='connected';t.links.holder='~bud';t.links.room={lease:{holder:'~bud'}};
 await t.links.connect();assert.equal(t.links.peers.get('~bud'),t.peer);t.links.close();
});
test('RTC refuses input before hello and rejects incorrect session binding',()=>{
 const t=setup();t.send({type:'input'});assert.equal(t.messages.length,0);assert.match(t.errors[0],/before identity/);t.links.close();
 const u=setup();u.send({type:'hello',ship:'~bud',session,connection:u.peer.connection});assert.equal(u.peer.ready,false);assert.match(u.errors[0],/identity mismatch/);u.links.close();
});
test('RTC ignores old epochs and enforces bounded send buffering',()=>{
 const t=setup();t.hello();t.send({epoch:3,type:'input'});assert.equal(t.messages.length,0);t.channel.bufferedAmount=65537;assert.equal(t.links.send('~bud',{type:'input'}),false);t.links.close();
});
test('intentional peer retirement is counted separately from live channel errors',()=>{
 const t=setup();t.channel.onerror();assert.equal(t.errors.length,1);t.links.closePeers();t.channel.onerror();assert.equal(t.errors.length,1);assert.equal(t.links.diagnostics.retiredConnections,1);t.links.close();
});
test('idle links exchange keepalives without delivering them as game inputs',()=>{
 const t=setup();t.hello();t.links.holder='~bud';const now=performance.now();t.peer.lastPing=now-5001;t.links.heartbeat(now);
 assert.equal(t.sent.at(-1).type,'ping');t.send({type:'ping'});assert.equal(t.sent.at(-1).type,'pong');t.send({type:'pong'});assert.equal(t.messages.length,0);assert.equal(t.peer.ready,true);t.links.close();
});
test('silent participant channels recover, but the host keeps suspended phone participants',()=>{
 const t=setup();t.hello();t.links.holder='~bud';const now=performance.now();t.peer.lastReceived=now-16000;t.links.heartbeat(now);assert.equal(t.peer.retired,true);t.links.close();
 const host=setup();host.hello();host.links.holder=host.links.our;host.peer.lastReceived=now-120000;host.links.heartbeat(now);assert.equal(host.peer.retired,undefined);host.links.close();
 const resumed=setup();resumed.hello();resumed.links.holder='~bud';resumed.links.heartbeatAt=now-120000;resumed.peer.lastReceived=now-120000;resumed.links.heartbeat(now);assert.equal(resumed.peer.retired,undefined);resumed.links.close();
});
