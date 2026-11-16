import {startNetwork} from './entry.mjs';
startNetwork().catch(error=>{document.getElementById('game').textContent='Unable to connect: '+error.message;console.error(error);});
