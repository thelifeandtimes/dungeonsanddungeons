import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';

const root = document.getElementById('exterior'), $ = id => root.querySelector('#' + id);
try {
  const art = JSON.parse($('art-data').textContent), textures = {}, templates = {}, images = new Map();
  const state = {x: 12, z: 14, heading: 4, clip: 'stand', time: 0, tour: false, target: null, moving: false, boundaries: false};
  const tl = new THREE.TextureLoader(), gltfLoader = new GLTFLoader();
  await Promise.all(Object.entries(art.textures).map(async ([key, url]) => {
    const texture = await tl.loadAsync(url); texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.magFilter = THREE.NearestFilter; texture.minFilter = THREE.NearestMipmapNearestFilter; textures[key] = texture;
  }));
  const sharedKitTexture = await tl.loadAsync(art.kitTexture);
  sharedKitTexture.colorSpace = THREE.SRGBColorSpace; sharedKitTexture.flipY = false;
  sharedKitTexture.magFilter = THREE.NearestFilter; sharedKitTexture.minFilter = THREE.NearestMipmapNearestFilter;
  const stone = new THREE.MeshStandardMaterial({map: sharedKitTexture, color: 0xb6b1a1, roughness: 1});
  // Detail texture is sampled in model space, so instances share one shader.
  stone.onBeforeCompile = shader => {
    shader.uniforms.detailMap = {value: textures.cobblestone_01};
    shader.vertexShader = 'varying vec3 artPos; varying vec3 artNormal;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nartPos=position;artNormal=normal;');
    shader.fragmentShader = 'uniform sampler2D detailMap; varying vec3 artPos; varying vec3 artNormal;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec3 w=pow(abs(normalize(artNormal)),vec3(6.0));w/=max(w.x+w.y+w.z,.001);
      vec3 detail=texture2D(detailMap,artPos.zy/3.2).rgb*w.x+texture2D(detailMap,artPos.xz/3.2).rgb*w.y+texture2D(detailMap,artPos.xy/3.2).rgb*w.z;
      diffuseColor.rgb*=mix(vec3(1.),detail*2.1,.72);`);
  };
  await Promise.all(Object.entries(art.models).map(async ([key, definition]) => {
    definition.images = [{uri: art.kitTexture}];
    const scene = (await gltfLoader.parseAsync(JSON.stringify(definition), '')).scene;
    scene.updateMatrixWorld(true);
    const pieces = [], oldTextures = new Set(), oldMaterials = new Set();
    scene.traverse(mesh => {
      if (!mesh.isMesh) return;
      pieces.push(mesh.geometry.clone().applyMatrix4(mesh.matrixWorld));
      oldMaterials.add(mesh.material); if (mesh.material.map) oldTextures.add(mesh.material.map);
      mesh.geometry.dispose();
    });
    const geometry = mergeGeometries(pieces); pieces.forEach(g => g.dispose());
    oldMaterials.forEach(m => m.dispose()); oldTextures.forEach(t => t.dispose());
    if (!geometry) throw new Error('Unable to combine ' + key);
    templates[key] = {geometry, material: stone};
  }));
  await Promise.all(art.characters.flatMap(character => Object.entries(character.clips).map(async ([name, clip]) => {
    const image = new Image(); image.src = clip.image; await image.decode(); images.set(character.id + ':' + name, image);
  })));

  const renderer = new THREE.WebGLRenderer({antialias: false}); renderer.setPixelRatio(1);
  renderer.domElement.className = 'world'; renderer.domElement.tabIndex = 0;
  renderer.domElement.setAttribute('role', 'application');
  renderer.domElement.setAttribute('aria-label', 'Exterior exploration. Click to walk, or focus here and use WASD or arrow keys. Shift runs. Escape stops.');
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.18;
  $('stage').prepend(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x29372f); scene.fog = new THREE.Fog(0x29372f, 25, 53);
  const camera = new THREE.OrthographicCamera(-13, 13, 9.5, -9.5, .1, 90);
  const yaw = .54, right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), back = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const hemi = new THREE.HemisphereLight(0xb7c8c1, 0x494232, 2.1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xf5d49d, 2.7); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = .035; sun.shadow.bias = -.0001;
  Object.assign(sun.shadow.camera, {left: -24, right: 24, top: 24, bottom: -24, near: .5, far: 65});
  scene.add(sun, sun.target);
  const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(720, 520), .22, .5, 1.2)); composer.addPass(new OutputPass());

  // Original procedural vegetation and ground treatment, not assets from KayKit.
  const noiseCanvas = document.createElement('canvas'); noiseCanvas.width = noiseCanvas.height = 64;
  const nc = noiseCanvas.getContext('2d'), pixels = nc.createImageData(64, 64);
  for (let i = 0; i < 4096; i++) {
    const n = Math.floor(145 + 95 * hash(i % 64, Math.floor(i / 64), 72));
    pixels.data.set([n, n, n, 255], i * 4);
  }
  nc.putImageData(pixels, 0, 0);
  const noise = new THREE.CanvasTexture(noiseCanvas); noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
  noise.magFilter = THREE.NearestFilter; noise.minFilter = THREE.NearestMipmapNearestFilter; noise.colorSpace = THREE.SRGBColorSpace;
  const natureMat = new THREE.MeshStandardMaterial({vertexColors: true, map: noise, roughness: 1});
  function paintGeometry(geometry, color, jitter = 0) {
    const c = new THREE.Color(color), count = geometry.attributes.position.count, values = [];
    for (let i = 0; i < count; i++) {
      const p = new THREE.Vector3().fromBufferAttribute(geometry.attributes.position, i);
      const shade = 1 - jitter + jitter * hash(Math.round(p.x * 150), Math.round(p.y * 51 + p.z * 231), 30);
      values.push(c.r * shade, c.g * shade, c.b * shade);
    }
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(values, 3)); return geometry;
  }
  const parts = [paintGeometry(new THREE.CylinderGeometry(.09, .24, 5, 7).translate(0, 2.5, 0), 0x716043, .18)];
  for (let i = 0; i < 5; i++) {
    const geo = new THREE.ConeGeometry(1.55 - i * .235, 2.2 - i * .14, 9, 2);
    const pos = geo.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      const x = pos.getX(j), z = pos.getZ(j), h = hash(Math.round(x * 100), Math.round(z * 100), i * 17);
      pos.setXYZ(j, x * (.8 + h * .35), pos.getY(j) + h * .22, z * (.8 + h * .35));
    }
    geo.translate(.05 * Math.sin(i * 3), 2.15 + i * .72, 0); geo.computeVertexNormals();
    parts.push(paintGeometry(geo, [0x45583d, 0x4b6241, 0x516945, 0x5a7148, 0x637c51][i], .28));
  }
  templates.pine = {geometry: mergeGeometries(parts), material: natureMat}; parts.forEach(g => g.dispose());
  templates.rock = {geometry: paintGeometry(new THREE.IcosahedronGeometry(.7, 1).scale(1.2, .65, .85).translate(0, .27, 0), 0x838876, .4), material: natureMat};
  const grassParts = [];
  for (let i = 0; i < 5; i++) grassParts.push(paintGeometry(new THREE.ConeGeometry(.07, .65 + (i % 3) * .15, 3).rotateZ((i - 2) * .24).translate((i - 2) * .09, .25, Math.sin(i * 5) * .12), 0x79815c, .2));
  templates.grass = {geometry: mergeGeometries(grassParts), material: natureMat}; grassParts.forEach(g => g.dispose());
  const iron = new THREE.MeshStandardMaterial({color: 0x3b403a, roughness: .8, metalness: .5});
  templates.gate_lintel = {geometry: new THREE.BoxGeometry(6.2, .55, 1.1).translate(0, 3.65, 0), material: new THREE.MeshStandardMaterial({map: textures.cobblestone_01, color: 0x98917d, roughness: 1})};
  const brazierParts = [new THREE.CylinderGeometry(.12, .24, 1.1, 7).translate(0, .55, 0), new THREE.CylinderGeometry(.48, .18, .36, 9).translate(0, 1.2, 0)];
  templates.brazier = {geometry: mergeGeometries(brazierParts), material: iron}; brazierParts.forEach(g => g.dispose());
  const glowCanvas = document.createElement('canvas'); glowCanvas.width = glowCanvas.height = 64;
  const gc = glowCanvas.getContext('2d'), gradient = gc.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, '#ffffffe0'); gradient.addColorStop(.22, '#ffffff90'); gradient.addColorStop(1, '#ffffff00');
  gc.fillStyle = gradient; gc.fillRect(0, 0, 64, 64); const glowTexture = new THREE.CanvasTexture(glowCanvas);
  const flameGeometry = new THREE.IcosahedronGeometry(.21, 1).scale(1, 1.9, 1), flameMaterial = new THREE.MeshBasicMaterial({color: 0xffbd60});
  const glowMaterial = new THREE.SpriteMaterial({map: glowTexture, color: 0xffaa52, transparent: true, opacity: .4, depthWrite: false, blending: THREE.AdditiveBlending});
  const terrainMaterial = new THREE.MeshStandardMaterial({vertexColors: true, map: textures.cobblestone_01, roughness: 1});
  terrainMaterial.onBeforeCompile = shader => {
    shader.uniforms.soilMap = {value: noise};
    shader.vertexShader = 'attribute float roadBlend; varying float pathFactor;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npathFactor=roadBlend;');
    shader.fragmentShader = 'uniform sampler2D soilMap; varying float pathFactor;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb *= mix(texture2D(soilMap,vMapUv*.5).rgb,texture2D(map,vMapUv).rgb,pathFactor);');
  };
  const edgeMaterial = new THREE.LineBasicMaterial({color: 0xe2b965, transparent: true, opacity: .6});
  const tmp = new THREE.Object3D(); let stream, dirty = true, disposedChunks = 0;

  function mountChunk(data) {
    const group = new THREE.Group(), owned = [], instances = [], edgeSize = CHUNK_SIZE, segments = 24;
    const geo = new THREE.PlaneGeometry(edgeSize, edgeSize, segments, segments); geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, uv = geo.attributes.uv, colors = [], roadBlends = [];
    const grass = new THREE.Color(0x586345), road = new THREE.Color(0x93866a);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + data.cx * CHUNK_SIZE + edgeSize / 2, z = pos.getZ(i) + data.cz * CHUNK_SIZE + edgeSize / 2;
      pos.setXYZ(i, x, groundHeight(x, z) - .035, z); uv.setXY(i, x / 3.2, z / 3.2);
      const t = Math.max(0, Math.min(1, (3.6 - roadDistance(x, z)) / 1.7));
      roadBlends.push(t);
      const c = grass.clone().lerp(road, t).multiplyScalar(1.5 + hash(Math.round(x), Math.round(z), 10) * .26);
      colors.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); geo.computeVertexNormals(); owned.push(geo);
    geo.setAttribute('roadBlend', new THREE.Float32BufferAttribute(roadBlends, 1));
    const terrain = new THREE.Mesh(geo, terrainMaterial); terrain.receiveShadow = true; group.add(terrain);
    const byKind = new Map();
    for (const object of data.objects) {if (!byKind.has(object.kind)) byKind.set(object.kind, []); byKind.get(object.kind).push(object);}
    for (const [kind, objects] of byKind) {
      const template = templates[kind], mesh = new THREE.InstancedMesh(template.geometry, template.material, objects.length);
      for (const [i, object] of objects.entries()) {
        tmp.position.set(object.x, groundHeight(object.x, object.z) + (kind === 'floor_tile_large' ? .03 : 0), object.z);
        tmp.scale.setScalar(object.scale); tmp.rotation.set(0, object.rotation, 0); tmp.updateMatrix(); mesh.setMatrixAt(i, tmp.matrix);
        if (kind === 'brazier') {
          const light = new THREE.PointLight(0xffaf61, 24, 8, 2); light.position.set(object.x, 1.55, object.z); group.add(light);
          const flame = new THREE.Mesh(flameGeometry, flameMaterial); flame.position.copy(light.position); group.add(flame);
          const glow = new THREE.Sprite(glowMaterial); glow.position.copy(light.position); glow.scale.set(1.9, 2.3, 1); group.add(glow);
        }
      }
      mesh.castShadow = kind !== 'grass'; mesh.receiveShadow = true; mesh.computeBoundingSphere(); group.add(mesh); instances.push(mesh);
    }
    const x = data.cx * CHUNK_SIZE, z = data.cz * CHUNK_SIZE;
    const edgeGeo = new THREE.BufferGeometry().setFromPoints([[x,z],[x+edgeSize,z],[x+edgeSize,z+edgeSize],[x,z+edgeSize],[x,z]].map(([a,b])=>new THREE.Vector3(a,.45,b)));
    const edge = new THREE.Line(edgeGeo, edgeMaterial); edge.visible = state.boundaries; group.add(edge); owned.push(edgeGeo);
    scene.add(group); dirty = true;
    return {group, owned, instances, edge};
  }
  function unmountChunk(handle) {
    scene.remove(handle.group); handle.owned.forEach(g => g.dispose()); handle.instances.forEach(m => m.dispose());
    handle.group.clear(); disposedChunks++; dirty = true;
  }
  const actors = [];
  for (const [i, provider] of ['lpc', 'cozyric'].entries()) {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    texture.magFilter = texture.minFilter = THREE.NearestFilter; texture.generateMipmaps = false;
    const material = new THREE.MeshStandardMaterial({map: texture, emissiveMap: texture, emissive: 0xffffff, emissiveIntensity: .28, roughness: 1, alphaTest: .45, side: THREE.DoubleSide});
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material); mesh.rotation.y = yaw; scene.add(mesh);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, .7), new THREE.MeshBasicMaterial({map: glowTexture, color: 0x0c1613, transparent: true, opacity: .65, depthWrite: false}));
    shadow.rotation.x = -Math.PI / 2; scene.add(shadow);
    actors.push({i, provider, canvas, texture, mesh, shadow, geometryKey: '', paintKey: ''});
  }
  function updateActors() {
    const view = $('display').value;
    for (const actor of actors) {
      const id = $(actor.provider === 'lpc' ? 'lpc' : 'cozy').value, definition = art.characters.find(c => c.id === id);
      const clip = definition.clips[state.clip], [w, h] = clip.cell, scale = 2.1 / definition.heightPx;
      if (actor.geometryKey !== id) {
        actor.mesh.geometry.dispose(); actor.mesh.geometry = new THREE.PlaneGeometry(w * scale, h * scale);
        actor.mesh.geometry.translate((w / 2 - definition.anchor[0]) * scale, (definition.anchor[1] - h / 2) * scale, 0);
        actor.geometryKey = id;
      }
      const frame = Math.floor(state.time * (state.clip === 'run' ? 12 : 9)) % clip.frames, key = `${id}:${state.clip}:${state.heading}:${frame}`;
      if (actor.paintKey !== key) {
        actor.canvas.width = w; actor.canvas.height = h;
        actor.canvas.getContext('2d').drawImage(images.get(id + ':' + state.clip), frame * w, state.heading * h, w, h, 0, 0, w, h);
        actor.texture.needsUpdate = true; actor.paintKey = key;
      }
      const offset = view === 'both' ? (actor.i ? .95 : -.95) : 0;
      const x = state.x + right.x * offset, z = state.z + right.z * offset, y = groundHeight(x, z) + .12;
      actor.mesh.position.set(x, y, z); actor.shadow.position.set(x, y - .01, z);
      actor.mesh.visible = actor.shadow.visible = stream.has(x, z) && (view === 'both' || view === actor.provider);
    }
  }
  const map = $('chunk-map').getContext('2d');
  function updateMap() {
    if (!stream) return;
    map.clearRect(0, 0, 100, 100); const [cx, cz] = chunkAt(state.x, state.z);
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      const key = chunkKey(cx + dx, cz + dz), x = (dx + 2) * 20 + 2, y = (dz + 2) * 20 + 2;
      map.fillStyle = stream.active.has(key) ? '#a9b58a' : stream.cache.has(key) ? '#566b5e' : '#263937'; map.fillRect(x, y, 16, 16);
      if (stream.wanted.has(key) && !stream.active.has(key)) {map.strokeStyle = stream.errors.has(key) ? '#dd8060' : '#d8b975'; map.strokeRect(x+.5, y+.5, 15, 15);}
    }
    const px = 40 + (state.x / CHUNK_SIZE - cx) * 20, pz = 40 + (state.z / CHUNK_SIZE - cz) * 20;
    map.fillStyle = '#102428'; map.beginPath(); map.arc(px, pz, 4, 0, Math.PI * 2); map.fill();
    map.fillStyle = '#faf0d3'; map.beginPath(); map.arc(px, pz, 2, 0, Math.PI * 2); map.fill();
    $('coordinates').textContent = `E ${state.x.toFixed(1)} · S ${state.z.toFixed(1)}  /  section ${cx}, ${cz}`;
    const near = LANDMARKS.find(p => Math.hypot(p.x - state.x, p.z - state.z) < 23);
    $('place').textContent = near ? near.name : 'The cedar verge';
  }
  function updateStats() {
    if (!stream) return;
    $('active').textContent = `${stream.active.size} / 9`; $('cached').textContent = `${stream.cache.size} / 24`;
    $('built').textContent = stream.stats.mounted; $('retired').textContent = stream.stats.retired;
    $('bytes').textContent = `${(stream.stats.bytes / 1024).toFixed(1)} KB`;
    $('load-summary').textContent = `${stream.active.size} active · ${stream.pending.size} loading · ${stream.stats.retired} retired`;
    $('map-caption').textContent = `${stream.active.size} nearby sections`;
    $('retry').hidden = !stream.errors.size;
    if (stream.has(state.x, state.z) && $('notice').textContent.startsWith('Loading')) notice('');
    updateMap(); dirty = true;
  }
  stream = new ChunkStream({provider: localProvider(() => $('slow').checked ? 700 : 0), mount: mountChunk, unmount: unmountChunk, changed: updateStats});
  stream.focus(state.x, state.z);
  let focusKey = chunkKey(...chunkAt(state.x, state.z)), keys = new Set(), touchVector = null, lastStatus = $('notice').textContent;
  const notice = text => {if (lastStatus !== text) {$('notice').textContent = text; lastStatus = text;}};
  function setTour(value) {state.tour = value; $('tour').setAttribute('aria-pressed', String(value)); $('tour').textContent = value ? 'Stop walking' : 'Follow the road';}
  function stop() {keys.clear(); touchVector = null; state.target = null; setTour(false); state.moving = false; state.clip = 'stand'; dirty = true;}
  function jump(index) {
    stop(); const destination = LANDMARKS[index]; state.x = destination.x; state.z = destination.z;
    focusKey = chunkKey(...chunkAt(state.x, state.z)); stream.focus(state.x, state.z); updateMap(); dirty = true;
  }
  function passable(x, z) {
    const offsets = $('display').value === 'both' ? [-.95, .95] : [0];
    return offsets.every(offset => !stream.blocked(x + right.x * offset, z + right.z * offset, .25));
  }
  function loadedParty(x, z) {
    return ($('display').value === 'both' ? [-.95, .95] : [0]).every(offset => stream.has(x + right.x * offset, z + right.z * offset));
  }
  function step(dt) {
    let u = 0, v = 0, run = keys.has('Shift');
    if (touchVector) [u, v] = touchVector;
    if (keys.has('ArrowLeft') || keys.has('a')) u--;
    if (keys.has('ArrowRight') || keys.has('d')) u++;
    if (keys.has('ArrowUp') || keys.has('w')) v--;
    if (keys.has('ArrowDown') || keys.has('s')) v++;
    let dx = right.x * u + back.x * v, dz = right.z * u + back.z * v;
    if (state.tour) {dz = -1; dx = (roadCenterX(state.x, state.z - 2) - state.x) * .7; run = true;}
    else if (state.target) {
      dx = state.target.x - state.x; dz = state.target.z - state.z;
      if (Math.hypot(dx, dz) < .15) {state.target = null; dx = dz = 0;}
    }
    const length = Math.hypot(dx, dz); state.moving = false;
    if (length > .001) {
      const distance = Math.min(dt * (run ? 7.5 : 4), state.target ? length : Infinity); dx = dx / length * distance; dz = dz / length * distance;
      state.heading = (Math.round(Math.atan2(dx * right.x + dz * right.z, -(dx * back.x + dz * back.z)) / (Math.PI / 4)) + 8) % 8;
      const nx = state.x + dx, nz = state.z + dz;
      if (passable(nx, nz)) {state.x = nx; state.z = nz; state.moving = true; notice('');}
      else if (!loadedParty(nx, nz)) notice(inWorld(...chunkAt(nx,nz)) ? 'Waiting for this section…' : 'Edge of the study world');
      else {
        if (passable(nx, state.z) && Math.abs(dx) > .001) {state.x = nx; state.moving = true;}
        else if (passable(state.x, nz) && Math.abs(dz) > .001) {state.z = nz; state.moving = true;}
        if (!state.moving) {notice('Path blocked · choose open ground'); state.target = null; setTour(false);}
      }
      dirty = true;
    }
    if (!stream.has(state.x, state.z)) notice(stream.errors.size ? 'A section failed to load · retry below' : 'Loading nearby ground…');
    else if (stream.errors.size && !length) notice('A section failed to load · retry below');
    else if (!length && (lastStatus.startsWith('Loading') || lastStatus.startsWith('Waiting') && loadedParty(state.x, state.z))) notice('');
    const clip = state.moving ? (run ? 'run' : 'walk') : 'stand'; if (state.clip !== clip) dirty = true; state.clip = clip;
    if (state.moving) {state.time += dt; updateMap(); dirty = true;}
    const newFocus = chunkKey(...chunkAt(state.x, state.z));
    if (newFocus !== focusKey) {focusKey = newFocus; stream.focus(state.x, state.z);}
  }
  function refresh() {
    camera.position.set(state.x + back.x * 26, 21, state.z + back.z * 26); camera.lookAt(state.x, 1.1, state.z);
    sun.position.set(state.x - 10, 24, state.z - 7); sun.target.position.set(state.x, 0, state.z); sun.target.updateMatrixWorld();
    updateActors(); composer.render(); dirty = false;
  }
  const raycaster = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  renderer.domElement.addEventListener('pointerdown', event => {
    renderer.domElement.focus({preventScroll: true}); stop();
    const rect = renderer.domElement.getBoundingClientRect(), ndc = new THREE.Vector2((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
    raycaster.setFromCamera(ndc, camera); const point = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(plane, point)) state.target = {x: point.x, z: point.z};
  });
  root.addEventListener('keydown', event => {
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(event.target.tagName)) return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (key === 'Escape') {stop(); return;}
    if (!['w','a','s','d','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Shift'].includes(key)) return;
    event.preventDefault(); state.target = null; setTour(false); keys.add(key);
  });
  window.addEventListener('keyup', event => keys.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key));
  window.addEventListener('blur', stop);
  document.addEventListener('visibilitychange', () => {if (document.hidden) stop();});
  for (const button of root.querySelectorAll('[data-move]')) {
    button.addEventListener('pointerdown', event => {event.preventDefault(); stop(); button.setPointerCapture(event.pointerId); touchVector = button.dataset.move.split(',').map(Number);});
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(name, () => {touchVector = null;});
  }
  $('tour').onclick = () => {state.target = null; setTour(!state.tour);}; $('return').onclick = () => jump(0);
  $('landmark').onchange = event => {if (event.target.value !== '') jump(Number(event.target.value)); event.target.value = '';};
  for (const id of ['cozy', 'lpc', 'display']) $(id).onchange = () => {
    const name = art.characters.find(c => c.id === $('cozy').value).name;
    $('actor-legend').innerHTML = ($('display').value !== 'cozyric' ? '<span><b>●</b> LPC body base</span>' : '') + ($('display').value !== 'lpc' ? `<span><i>●</i> CozyRic ${name.toLowerCase()}</span>` : '');
    dirty = true;
  };
  $('boundaries').onchange = event => {state.boundaries = event.target.checked; for (const {handle} of stream.active.values()) handle.edge.visible = state.boundaries; dirty = true;};
  $('retry').onclick = () => stream.retry();
  const observer = new ResizeObserver(() => {
    const width = Math.max(240, Math.round($('stage').clientWidth)), height = Math.round($('stage').clientHeight);
    // Keep a useful field of view on phones without shrinking the sprites to dots.
    const vertical = width < 480 ? 21 : 19, aspect = width / height;
    camera.left = -vertical * aspect / 2; camera.right = vertical * aspect / 2; camera.top = vertical / 2; camera.bottom = -vertical / 2; camera.updateProjectionMatrix();
    renderer.setSize(Math.min(width, 1000), Math.round(height * Math.min(width, 1000) / width), false);
    composer.setSize(renderer.domElement.width, renderer.domElement.height); refresh();
  }); observer.observe($('stage'));
  let previous = performance.now(), elapsed = 0, running = true, raf;
  function animate(now) {
    if (!running) return; raf = requestAnimationFrame(animate);
    const dt = Math.min(.05, (now - previous) / 1000); previous = now;
    if (document.hidden) return; step(dt); elapsed += dt;
    if (dirty && elapsed >= 1 / 30) {elapsed = 0; refresh();}
  }
  raf = requestAnimationFrame(animate);
  function dispose() {
    running = false; cancelAnimationFrame(raf); observer.disconnect(); stream.dispose();
    const geometries = new Set(), materials = new Set(), maps = new Set();
    for (const t of Object.values(templates)) {geometries.add(t.geometry); materials.add(t.material);}
    for (const actor of actors) {geometries.add(actor.mesh.geometry); geometries.add(actor.shadow.geometry); materials.add(actor.mesh.material); materials.add(actor.shadow.material); maps.add(actor.texture);}
    [flameGeometry].forEach(g => geometries.add(g)); [flameMaterial, glowMaterial, terrainMaterial, edgeMaterial].forEach(m => materials.add(m));
    [...Object.values(textures), noise, sharedKitTexture, glowTexture].forEach(t => maps.add(t));
    geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); maps.forEach(t => t.dispose()); composer.dispose(); renderer.dispose();
  }
  window.addEventListener('pagehide', dispose, {once: true});
  window.exteriorStudy = {state, stream, renderer, scene, camera, actors, art, images, step, jump, refresh, setTour, stop, passable, dispose, get disposedChunks() {return disposedChunks;}};
  await stream.idle(); updateStats(); refresh(); notice('');
  dispatchEvent(new Event('exterior-ready'));
} catch (error) {
  console.error(error); $('notice').textContent = 'Exterior unavailable: ' + error.message; $('notice').setAttribute('role', 'alert');
}
