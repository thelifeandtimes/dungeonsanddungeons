// Interaction-mode battery: selection vs action, cancellation, build-mode isolation,
// placement previews, outcome states and the landscape touch layout. Runs on file://.
import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createState,act} from './engine.mjs';
import {mint} from './inventory.mjs';
import {spawnMonster} from './combat.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=dirname(fileURLToPath(import.meta.url)),out=join(root,'test-results'),url=pathToFileURL(join(root,'index.html')).href;await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
const checks=[],errors=[];const pass=(name,data={})=>{checks.push({name,...data});console.log('PASS '+name);};
const game=(archetype='warrior')=>act(createState({now:Date.now()}),{type:'create',name:'Wren',archetype,biome:'mountain'}).state;
function helpers(page){
 const get=()=>page.evaluate(()=>window.dungeonsGame.adapter.state),ui=expr=>page.evaluate(expr),receipt=()=>page.waitForFunction(()=>!window.dungeonsGame.adapter.pending);
 const click=(a,id)=>page.locator(`[data-a="${a}"]${id!==undefined?`[data-id="${id}"]`:''}`).first().click();
 const load=async s=>{await page.evaluate(game=>{const g=window.dungeonsGame;g.controller.stop();g.adapter.importSave({schema:1,game,pending:null,assets:{},savedAt:Date.now()});g.ui.closePanel();},s);await page.waitForTimeout(350);};
 // Resolve a world point to the screen and prove that nothing in the HUD covers it.
 const point=async(x,z)=>{const p=await page.evaluate(([x,z])=>{const p=window.dungeonsGame.renderer.screenPoint(x,z),el=document.elementFromPoint(p.x,p.y);return{...p,canvas:el?.tagName==='CANVAS'};},[x,z]);assert.ok(p.canvas,`world point ${x},${z} is covered by the HUD`);return p;};
 return{get,ui,receipt,click,load,point};
}
try{
 // ---------------- Desktop: keyboard and pointer ----------------
 const page=await browser.newPage({viewport:{width:1280,height:800}});page.on('pageerror',e=>errors.push(e.message));
 const {get,ui,receipt,click,load,point}=helpers(page);
 await page.goto(url);await page.waitForFunction(()=>window.dungeonsGame?.ready,undefined,{timeout:60000});
 await page.locator('#create-form [data-a=pick-archetype][data-id=ranger]').click();
 await page.locator('#create-form [data-a=pick-biome][data-id=desert]').click();
 await page.locator('#create-form [name=name]').fill('Wren');await page.locator('#create-form button[type=submit]').click();
 await page.waitForFunction(()=>window.dungeonsGame.adapter.state.created);
 let s=await get();assert.equal(s.actors.hero.archetype,'ranger');assert.equal(s.worlds.hearth.biome,'desert');
 assert.equal(await ui(()=>window.dungeonsGame.ui.panel),null,'world is unobstructed after creation');
 assert.deepEqual(await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight]),[1280,800]);
 pass('Card-based creation applies discipline and biome; game opens full-screen');

 await load(game());
 const start=(await get()).actors.hero.position,chest=await point(4,21);
 await page.mouse.click(chest.x,chest.y);await page.waitForTimeout(600);
 s=await get();assert.deepEqual(await ui(()=>window.dungeonsGame.ui.selection),{kind:'object',id:'hearth/exterior:supply'});
 assert.equal(s.actors.hero.position.x,start.x,'first click only selects');assert.equal(await ui(()=>window.dungeonsGame.ui.mode),'inspect');
 assert.match(await page.locator('#context-action').innerText(),/Open/);assert.match(await page.locator('#target-frame').innerText(),/m away/);
 await page.mouse.click(chest.x,chest.y);
 await page.waitForFunction(()=>window.dungeonsGame.ui.panel==='loot',undefined,{timeout:15000});
 pass('First click selects without moving; second click on the same target walks and acts');

 await page.keyboard.press('Escape');assert.equal(await ui(()=>window.dungeonsGame.ui.selection),null);
 await page.keyboard.press('Escape');assert.equal(await ui(()=>window.dungeonsGame.ui.panel),null);
 await page.locator('.menu-rail [data-id=inventory]').waitFor({state:'hidden',timeout:2000});// menu collapses behind its handle
 await page.locator('.menu-handle').click();assert.equal(await page.locator('.menu-rail [data-id=inventory]').isVisible(),true,'handle slides the menu out');
 await page.keyboard.press('Escape');assert.equal(await ui(()=>window.dungeonsGame.ui.trays.menu),false,'Escape collapses the menu');await page.locator('.menu-rail [data-id=inventory]').waitFor({state:'hidden',timeout:2000});
 await page.locator('.menu-handle').click();await page.locator('.menu-rail [data-id=inventory]').click();assert.equal(await ui(()=>window.dungeonsGame.ui.panel),'inventory');
 assert.equal(await ui(()=>window.dungeonsGame.ui.trays.menu),false,'menu tray closes once a panel opens');assert.equal(await page.locator('.menu-rail [data-id=character]').isVisible(),true,'rail docks beside the open panel');
 await page.waitForFunction(()=>document.activeElement?.id==='panel-title',undefined,{timeout:3000});
 await page.keyboard.press('Escape');assert.equal(await ui(()=>window.dungeonsGame.ui.panel),null);
 assert.equal(await page.evaluate(()=>document.activeElement.classList.contains('menu-handle')),true,'focus returns to the menu handle');
 pass('Escape cascade: selection, then panel; collapsible menu and panel focus are managed');

 const trader=(await get()).actors['trader-hearth'].position,tp=await point(trader.x,trader.z);
 await page.mouse.move(tp.x,tp.y-30);await page.mouse.move(tp.x,tp.y-25);
 await page.waitForFunction(()=>!document.querySelector('#hover-label').hidden);assert.match(await page.locator('#hover-label').innerText(),/Mara/);
 await page.mouse.move(5,300);await page.keyboard.press('q');assert.equal((await ui(()=>window.dungeonsGame.ui.wheel))?.mode,'pinned','Q opens the action wheel');
 await page.locator('[data-a=wheel][data-id=attack]').click();
 await page.locator('[data-a=wheel][data-id="ability:ember"]').hover();
 assert.ok(await ui(()=>window.dungeonsGame.ui.overlay().range)>6,'hovering an ability previews its range');
 assert.equal(await page.locator('[data-a=wheel][data-id="ability:shoot"]').getAttribute('data-state'),'gear');
 assert.equal(await page.locator('[data-a=wheel][data-id="ability:shoot"] small').innerText(),'No bow');
 await page.keyboard.press('Escape');assert.equal(await ui(()=>window.dungeonsGame.ui.wheel),null,'Escape closes the wheel first');
 pass('Hover labels, action-wheel range preview and readable action prerequisites');

 // A prepared action is cancelled by walking, so the first ground click asks for confirmation.
 s=game();s.actors.hero.position={map:'hearth/keep',x:0,z:3};const foe=spawnMonster(s,'hearth/keep','sentinel',0,-1.5);foe.aiAt=s.now+600000;
 await load(s);await page.evaluate(id=>window.dungeonsGame.ui.setSelection({kind:'actor',id}),foe.id);
 assert.equal(await ui(()=>window.dungeonsGame.ui.mode),'combat');
 await page.evaluate(()=>{const s=window.dungeonsGame.adapter.state,h=s.actors.hero;h.pending={id:'fixture',ability:'ember',target:Object.keys(s.actors).find(id=>s.actors[id].monster&&s.actors[id].position.map==='hearth/keep'),aim:{x:0,z:0},map:'hearth/keep',started:s.now,due:s.now+60000,recovery:900};});
 const ground=await point(3,3);await page.mouse.click(ground.x,ground.y);await page.waitForTimeout(400);
 s=await get();assert.ok(s.actors.hero.pending,'windup kept after one ground click');assert.equal(s.actors.hero.position.x,0);
 assert.match(await page.locator('#hint').innerText(),/interrupts/);
 await page.mouse.click(ground.x,ground.y);await page.waitForFunction(()=>window.dungeonsGame.adapter.state.actors.hero.position.x>.5,undefined,{timeout:8000});
 assert.equal((await get()).actors.hero.pending,null,'second click moves and the engine cancels the windup');
 pass('Ground click during a windup needs confirmation before it cancels the action');

 // ---------------- Builder ----------------
 await load(game());await page.evaluate(()=>window.dungeonsGame.ui.setPanel('build'));
 await page.locator('[name=builder-map]').selectOption('hearth/exterior');await click('builder-open');await receipt();
 assert.equal(await ui(()=>window.dungeonsGame.ui.mode),'build');assert.equal(await page.locator('.hud-br').isHidden(),true,'actions hidden while building');
 const before=(await get()).actors.hero.position;await page.locator('canvas.world-canvas').focus();await page.keyboard.down('w');await page.waitForTimeout(500);await page.keyboard.up('w');await page.keyboard.press('1');
 assert.deepEqual((await get()).actors.hero.position,before,'movement and action keys are inert in build mode');
 await page.keyboard.press('2');assert.equal(await ui(()=>window.dungeonsGame.ui.build.tool),'place');
 await click('build-part','pillar');
 const bad=await point(12,2);await page.mouse.move(bad.x,bad.y);await page.mouse.move(bad.x+1,bad.y);
 let ghost=await ui(()=>window.dungeonsGame.ui.overlay().ghost);assert.equal(ghost.valid,false);assert.match(ghost.reason,/Overlaps/);
 const count=(await get()).editor.objects.length;await page.mouse.click(bad.x+1,bad.y);await page.waitForTimeout(300);
 assert.equal((await get()).editor.objects.length,count,'invalid preview is not placed');
 assert.ok((await ui(()=>window.dungeonsGame.ui.feed)).some(f=>f.state==='preview'&&/Overlaps/.test(f.reason)));
 const good=await point(8,16);await page.mouse.move(good.x,good.y);await page.mouse.move(good.x+1,good.y);
 ghost=await ui(()=>window.dungeonsGame.ui.overlay().ghost);assert.equal(ghost.valid,true);assert.equal(ghost.x%0.5,0,'snapped to the half-metre grid');
 await page.keyboard.press('r');assert.equal(await ui(()=>window.dungeonsGame.ui.build.rotation),1);
 await page.screenshot({path:join(out,'ux-builder-ghost.png')});
 await page.mouse.click(good.x+1,good.y);await receipt();s=await get();assert.equal(s.editor.objects.length,count+1);
 const placed=s.editor.objects.at(-1);assert.equal(placed.kind,'pillar');assert.equal(Math.round(placed.rotation/(Math.PI/2)),1);
 await page.keyboard.press('Control+z');await receipt();assert.equal((await get()).editor.objects.length,count);
 await page.keyboard.press('Control+y');await receipt();assert.equal((await get()).editor.objects.length,count+1);
 await page.evaluate(()=>window.dungeonsGame.ui.setPanel('inventory'));await page.waitForTimeout(200);
 assert.equal((await get()).editor.objects.length,count+1,'draft survives a panel switch');assert.equal(await page.locator('#build-bar').isVisible(),true);
 await page.locator('#build-bar [data-a=panel][data-id=build]').click();assert.match(await page.locator('.draft-status').innerText(),/1 new piece/);
 await page.keyboard.press('1');await page.mouse.click(good.x+1,good.y);await page.waitForTimeout(200);
 assert.equal((await ui(()=>window.dungeonsGame.ui.selection))?.id,placed.id,'select tool picks the placed piece');
 await page.locator('#panel-body [data-a=builder-move-start]').click();const moved=await point(9,18);await page.mouse.move(moved.x,moved.y);await page.mouse.click(moved.x,moved.y);await receipt();
 const after=(await get()).editor.objects.find(o=>o.id===placed.id);assert.ok(Math.hypot(after.x-9,after.z-18)<=1&&after.x%.5===0&&after.z%.5===0,`moved and snapped near 9,18: ${after.x},${after.z}`);
 await click('builder-publish');await receipt();s=await get();assert.equal(s.editor,null);assert.equal(s.maps['hearth/exterior'].revision,2);
 pass('Builder: isolated mode, validity ghost, snap, rotate, undo/redo, move, draft kept across panels, publish');

 // ---------------- Outcomes ----------------
 await load(game());await page.evaluate(()=>window.dungeonsGame.ui.setPanel('network'));
 await click('demo','host-loss');await click('demo','correct-position');
 await page.waitForFunction(()=>window.dungeonsGame.ui.feed.some(f=>f.state==='pending'));
 assert.equal(await page.locator('#status-chip').isVisible(),true,'unreachable host is visible in the HUD');
 await click('demo','reconnect');await receipt();
 await page.waitForFunction(()=>window.dungeonsGame.ui.feed.some(f=>f.state==='corrected'));
 const feed=await ui(()=>window.dungeonsGame.ui.feed);assert.ok(feed.some(f=>/correct position/i.test(f.label)&&f.state==='accepted'),'pending outcome later settles as accepted');
 await click('demo','disconnect');await page.locator('[data-a=zoom][data-id=in]').click();await click('demo','raid-start');
 await page.waitForFunction(()=>window.dungeonsGame.ui.feed.some(f=>f.state==='rejected'&&/offline/i.test(f.reason)));await click('demo','reconnect');await receipt();
 pass('Outcome feed distinguishes pending, accepted, corrected and rejected results');

 // ---------------- Inventory and consequences ----------------
 s=game();const bow=mint(s,'bow',1,'backpack:hero');await load(s);await page.evaluate(()=>window.dungeonsGame.ui.setPanel('inventory'));
 await click('item',bow.id);const compare=await page.locator('.compare').innerText();
 assert.match(compare,/\+4 Ranged attack/);assert.match(compare,/Returns Iron sword and Kite shield/);
 const tonic=Object.values((await get()).items).find(i=>i.location==='backpack:hero'&&i.definition==='tonic');await click('item',tonic.id);
 await click('qty','all');assert.equal(await page.locator('#item-quantity').inputValue(),String(tonic.quantity));await click('qty','-1');assert.equal(await page.locator('#item-quantity').inputValue(),String(tonic.quantity-1));
 await click('drop',tonic.id);assert.match(await page.locator('#confirm-dialog').innerText(),/anyone can take/);await page.locator('#confirm-dialog button[value=cancel]').click();
 assert.equal((await get()).items[tonic.id].quantity,tonic.quantity,'cancelled drop changes nothing');
 s=act(game(),{type:'travel',world:'world-0',acknowledged:true}).state;await load(s);
 assert.equal(await page.locator('#risk-badge').isVisible(),true,'full-loot risk is always visible abroad');
 s.actors.hero.alive=false;s.actors.hero.hp=0;await load(s);assert.match(await page.locator('#death-overlay').innerText(),/vault is safe/i);
 await page.screenshot({path:join(out,'ux-desktop-death.png')});
 pass('Gear comparison, quantity stepper, confirmed drops, abroad risk badge and death explanation');
 await page.close();

 // ---------------- Landscape phone, touch ----------------
 const phone=await browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:2});
 const mobile=await phone.newPage();mobile.on('pageerror',e=>errors.push(e.message));const m=helpers(mobile);
 await mobile.goto(url);await mobile.waitForFunction(()=>window.dungeonsGame?.ready,undefined,{timeout:60000});
 const submit=await mobile.locator('#create-form button[type=submit]').boundingBox();assert.ok(submit.y+submit.height<=390,'begin button is reachable without scrolling');
 await mobile.screenshot({path:join(out,'ux-phone-create.png')});
 await mobile.locator('#create-form button[type=submit]').tap();await mobile.waitForFunction(()=>window.dungeonsGame.adapter.state.created);
 await m.load(game());
 assert.deepEqual(await mobile.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight]),[844,390]);
 assert.equal(await mobile.locator('#stick').isVisible(),true,'analog stick on touch devices');
 await mobile.locator('#map-tray').waitFor({state:'hidden',timeout:2000});await mobile.locator('.menu-rail').waitFor({state:'hidden',timeout:2000});// both trays start collapsed on a phone
 const small=await mobile.evaluate(()=>[...document.querySelectorAll('.menu-rail button,.wheel-item,#context-action,#stick,.tray-handle')].filter(b=>b.offsetParent&&b.checkVisibility({visibilityProperty:true})).map(b=>{const r=b.getBoundingClientRect();return{id:b.dataset.id||b.id,w:r.width,h:r.height};}).filter(r=>r.w<44||r.h<42));
 assert.deepEqual(small,[],'touch targets are at least 44 px');
 const sb=await mobile.locator('#stick').boundingBox(),pos0=(await m.get()).actors.hero.position;
 await mobile.evaluate(({x,y})=>{const el=document.querySelector('#stick'),fire=(type,dx)=>el.dispatchEvent(new PointerEvent(type,{pointerId:7,pointerType:'touch',clientX:x+dx,clientY:y,bubbles:true}));fire('pointerdown',0);fire('pointermove',50);window._stickUp=()=>fire('pointerup',50);},{x:sb.x+sb.width/2,y:sb.y+sb.height/2});
 await mobile.waitForTimeout(700);await mobile.evaluate(()=>window._stickUp());
 assert.ok(Math.hypot((await m.get()).actors.hero.position.x-pos0.x,(await m.get()).actors.hero.position.z-pos0.z)>.5,'stick drag walks');
 await mobile.locator('.menu-handle').tap();await mobile.locator('.menu-rail [data-id=inventory]').tap();
 const worldWidth=await mobile.evaluate(()=>document.querySelector('#stage').getBoundingClientRect().width);assert.ok(worldWidth>=400,'world stays usable beside an open panel: '+worldWidth);
 assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth),844);
 await mobile.screenshot({path:join(out,'ux-phone-panel.png')});
 await mobile.locator('#drawer [data-a=close-panel]').tap();
 const supply=await m.point(4,21);await mobile.touchscreen.tap(supply.x,supply.y);await mobile.waitForTimeout(300);
 assert.equal((await m.ui(()=>window.dungeonsGame.ui.selection))?.id,'hearth/exterior:supply');
 await mobile.screenshot({path:join(out,'ux-phone-select.png')});
 await mobile.locator('#context-action').tap();await mobile.waitForFunction(()=>window.dungeonsGame.ui.panel==='loot',undefined,{timeout:15000});
 assert.equal(await m.ui(()=>window.dungeonsGame.ui.wheel),null,'a quick tap acts without opening the wheel');
 await mobile.locator('#drawer [data-a=close-panel]').tap();await mobile.locator('.map-handle').tap();assert.equal(await mobile.locator('.minimap').isVisible(),true,'map handle expands the map');
 await mobile.screenshot({path:join(out,'ux-phone-map.png')});await mobile.locator('.map-handle').tap();
 pass('Landscape phone: collapsed trays, 44 px targets, analog stick, docked panel, tap-select and context action');

 // Hold-and-drag action wheel with real touch input: intent first, then a specific action.
 const cdp=await phone.newCDPSession(mobile),touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1}]});
 const chip=async id=>{const b=await mobile.locator(`[data-a=wheel][data-id="${id}"]`).boundingBox();return{x:b.x+b.width/2,y:b.y+b.height/2};};
 const drag=async(from,to,steps=6)=>{for(let i=1;i<=steps;i++){await touch('touchMove',from.x+(to.x-from.x)*i/steps,from.y+(to.y-from.y)*i/steps);await mobile.waitForTimeout(25);}};
 s=game();s.actors.hero.position={map:'hearth/keep',x:0,z:3};const target=spawnMonster(s,'hearth/keep','sentinel',0,-1.5);target.aiAt=s.now+600000;await m.load(s);
 const hubBox=await mobile.locator('#context-action').boundingBox(),hubAt={x:hubBox.x+hubBox.width/2,y:hubBox.y+hubBox.height/2};
 await touch('touchStart',hubAt.x,hubAt.y);await mobile.waitForTimeout(320);assert.equal((await m.ui(()=>window.dungeonsGame.ui.wheel))?.mode,'drag','holding the hub opens the wheel');
 const attackAt=await chip('attack');await drag(hubAt,attackAt);assert.equal((await m.ui(()=>window.dungeonsGame.ui.wheel)).hot,'attack');
 assert.equal(await mobile.locator('[data-a=wheel][data-id="ability:strike"]').isVisible(),true,'attack branch reveals the attacks');
 await drag(attackAt,hubAt);await touch('touchEnd');await mobile.waitForTimeout(150);
 assert.equal(await m.ui(()=>window.dungeonsGame.ui.wheel),null,'releasing back in the middle cancels');assert.equal((await m.ui(()=>window.dungeonsGame.ui.feed)).length,0,'cancel sends nothing');
 await touch('touchStart',hubAt.x,hubAt.y);await mobile.waitForTimeout(320);const supportAt=await chip('support');await drag(hubAt,supportAt);
 const guardAt=await chip('ability:guard');await drag(supportAt,guardAt);assert.equal((await m.ui(()=>window.dungeonsGame.ui.wheel)).hot,'ability:guard','dragging further out picks the action');
 await mobile.screenshot({path:join(out,'ux-phone-wheel.png')});await touch('touchEnd');
 await mobile.waitForFunction(()=>window.dungeonsGame.ui.feed.some(f=>/guard/i.test(f.label)&&f.state==='accepted'),undefined,{timeout:8000});
 await mobile.waitForFunction(()=>!window.dungeonsGame.adapter.state.actors.hero.pending&&window.dungeonsGame.adapter.state.actors.hero.cooldownUntil<window.dungeonsGame.adapter.state.now,undefined,{timeout:8000});
 await touch('touchStart',hubAt.x,hubAt.y);await mobile.waitForTimeout(320);await drag(hubAt,attackAt);const emberAt=await chip('ability:ember');await drag(attackAt,emberAt);await touch('touchEnd');
 await mobile.waitForFunction(id=>window.dungeonsGame.ui.selection?.id===id,target.id,{timeout:4000});
 await mobile.waitForFunction(()=>window.dungeonsGame.ui.feed.some(f=>/ember/i.test(f.label)),undefined,{timeout:10000});
 assert.match(await mobile.locator('#context-verb').innerText(),/Ember/,'the hub remembers the last attack for quick taps');
 await m.load(game());await mobile.locator('#context-action').tap();await mobile.waitForTimeout(150);
 assert.equal((await m.ui(()=>window.dungeonsGame.ui.wheel))?.mode,'pinned','with nothing to use, a tap opens the wheel for tapping');
 await mobile.locator('[data-a=wheel][data-id=items]').tap();await mobile.locator('[data-a=wheel][data-id^="item:"]').first().tap();
 await mobile.waitForFunction(()=>window.dungeonsGame.ui.feed.length>0,undefined,{timeout:5000});assert.equal(await m.ui(()=>window.dungeonsGame.ui.wheel),null);
 pass('Action wheel: hold, drag to an intent, drag out to an action; center cancels; tap mode; auto-target; quick-tap memory');
 await m.load(game());

 await mobile.evaluate(()=>window.dungeonsGame.ui.setPanel('build'));await mobile.locator('[name=builder-map]').selectOption('hearth/exterior');await mobile.locator('[data-a=builder-open]').first().tap();await m.receipt();
 await mobile.locator('#drawer [data-a=build-part][data-id=pillar]').tap();await mobile.locator('#drawer [data-a=close-panel]').tap();
 const n0=(await m.get()).editor.objects.length,spot=await m.point(8,16);await mobile.touchscreen.tap(spot.x,spot.y);await mobile.waitForTimeout(250);
 assert.equal((await m.get()).editor.objects.length,n0,'first tap only previews');assert.equal((await m.ui(()=>window.dungeonsGame.ui.overlay().ghost)).valid,true);
 await mobile.screenshot({path:join(out,'ux-phone-builder.png')});
 await mobile.touchscreen.tap(spot.x,spot.y);await m.receipt();assert.equal((await m.get()).editor.objects.length,n0+1,'second tap places');
 pass('Touch builder: tap previews, tap again commits');
 await phone.close();

 const tall=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});tall.on('pageerror',e=>errors.push(e.message));const t=helpers(tall);
 await tall.goto(url);await tall.waitForFunction(()=>window.dungeonsGame?.ready,undefined,{timeout:60000});await t.load(game());
 await tall.evaluate(()=>window.dungeonsGame.ui.setPanel('inventory'));const sheet=await tall.locator('#drawer').boundingBox(),world=await tall.locator('#stage').boundingBox();
 assert.ok(sheet.y>world.y&&world.height>250,'portrait uses a bottom sheet below a visible world');
 await tall.screenshot({path:join(out,'ux-portrait-sheet.png')});await tall.close();
 pass('Portrait fallback: bottom sheet keeps the world visible');

 assert.deepEqual(errors,[]);
 await writeFile(join(out,'ux-report.json'),JSON.stringify({checkedAt:new Date().toISOString(),checks,errors},null,2));console.log(JSON.stringify({passed:checks.length,errors}));
}catch(error){console.error(error);console.error(errors);process.exitCode=1;}finally{await browser.close();}
