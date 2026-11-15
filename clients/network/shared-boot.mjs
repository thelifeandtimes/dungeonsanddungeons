import {startShared} from './shared.mjs';
startShared(document.getElementById('game'),JSON.parse(document.getElementById('game-art').textContent)).catch(error=>{
 document.getElementById('game').textContent='Unable to start shared exploration: '+error.message;
 console.error(error);
});
if('serviceWorker' in navigator&&location.protocol==='https:')window.addEventListener('load',()=>navigator.serviceWorker.register('/apps/dungeons/play-sw.js',{scope:'/apps/dungeons/'}).catch(()=>{}));
