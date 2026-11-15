import test from 'node:test';
import assert from 'node:assert/strict';
import {connectionSettings,worldFromSearch,playtestReport} from '../clients/network/playtest.mjs';
test('public STUN requires explicit opt-in; arbitrary URL settings are ignored',()=>{
 assert.deepEqual(connectionSettings('').rtc.iceServers,[]);
 assert.deepEqual(connectionSettings('?ice=turn:untrusted').rtc.iceServers,[]);
 assert.deepEqual(connectionSettings('?ice=stun').rtc.iceServers,[{urls:'stun:stun.cloudflare.com:3478'}]);
 assert.equal(worldFromSearch('?world=~sampel-palnet-sampel-palnet--sampel-palnet-sampel-palnet'),'~sampel-palnet-sampel-palnet--sampel-palnet-sampel-palnet');
 assert.equal(worldFromSearch('?world=<script>'),null);
});
test('playtest export excludes secrets and raw errors while retaining measurements',()=>{
 const secret='secret-credential-value';
 const client={home:{our:'~bud',host:'~nec',session:secret,replica:{revision:3},room:{world:{tick:5}}},state:{tick:8},metrics:{live:[{ms:41,seq:1,epoch:2,accepted:true,transport:'webrtc',reason:'moved',session:secret,sdp:secret}],commits:[{ms:1200,baseTick:4,tick:5,inputs:1,credential:secret}],failures:[{reason:secret}],queueHigh:3}};
 const report=playtestReport(client,[{ship:'~nec',state:'connected',localCandidate:'srflx',remoteCandidate:'host',sdp:secret,address:secret}],{queue:{active:1,tasks:new Map()},errors:[]},'stun');
 assert.equal(JSON.stringify(report).includes(secret),false);assert.equal(report.live[0].ms,41);assert.equal(report.checkpoints[0].ms,1200);assert.equal(report.failureCount,1);assert.equal(report.connections[0].localCandidate,'srflx');
});
