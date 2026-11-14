import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PeerLinks} from '../clients/network/rtc.mjs';
const session='a'.repeat(32),remote='b'.repeat(32);
class Connection {
 constructor(){this.connectionState='new';}
 close(){this.connectionState='closed';this.onconnectionstatechange?.();}
}
function setup(){
 const errors=[],messages=[],sent=[];const gateway={subscribe(){return()=>{};}};
 globalThis.RTCPeerConnection=Connection;
 const links=new PeerLinks(gateway,{onError:e=>errors.push(e.message),onMessage:(who,message)=>messages.push({who,message})});
 links.epoch=4;links.our='~zod';links.session=session;
 const peer=links.create('~bud',remote,'c'.repeat(32));
 const channel={readyState:'open',bufferedAmount:0,send:s=>sent.push(JSON.parse(s)),close(){}};links.attach(peer,channel);
 const send=value=>channel.onmessage({data:JSON.stringify({epoch:4,...value})});
 const hello=()=>send({type:'hello',ship:'~bud',session:remote,connection:peer.connection});
 return{links,peer,channel,send,hello,errors,messages,sent};
}
test('RTC sender identity comes from authenticated peer, not message fields',()=>{
 const t=setup();t.hello();t.send({type:'input',ship:'~nec',seq:1});assert.equal(t.messages[0].who,'~bud');t.links.close();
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
