// Prototype balance is deliberately centralized; asset selections are settled.
export const SAVE_VERSION = 1;
export const RULE_VERSION = 'local-game-1';
export const POINT_BUDGET = 48;
export const RATING_CAP = 13;
export const HOME = 'hearth';
export const PLAYER = 'hero';
export const RATINGS = [
 ['vitality','Vitality','Maximum health'],['defense','Defense','Physical mitigation'],['magic','Magic','Spell potency'],['ranged','Ranged attack','Bow damage'],
 ['melee','Melee attack','Close damage'],['speed','Speed','Bounded action recovery'],['intellect','Intellect','Hints and spell efficiency'],['stamina','Stamina','Exertion pool'],
 ['mana','Mana','Spell pool'],['accuracy','Accuracy','Hit chance'],['evasion','Evasion','Avoid attacks'],['block','Block','Shield defense'],
 ['critChance','Critical chance','Critical hit chance'],['critPower','Critical power','Critical hit strength'],['warding','Warding','Elemental mitigation'],
 ['fortitude','Fortitude','Poison resistance'],['resolve','Resolve','Control resistance'],['recovery','Recovery','Restoration out of combat'],
 ['perception','Perception','Reveal hidden creatures and traps'],['stealth','Stealth','Concealment'],['luck','Luck','Exploration rewards'],
 ['carry','Carry capacity','Backpack weight allowance'],['craft','Craftsmanship','Construction and repair'],['alchemy','Alchemy','Potions and reagents'],
].map(([id,name,description])=>({id,name,description}));
export const ARCHETYPES = [
 {id:'warrior',name:'Warrior',description:'A steady blade and a shield.',focus:['vitality','melee','defense','stamina','block','accuracy'],weapon:'sword',offhand:'shield',look:2},
 {id:'guardian',name:'Guardian',description:'Hold the line and stagger attackers.',focus:['defense','vitality','block','resolve','fortitude','melee'],weapon:'mace',offhand:'shield',look:2},
 {id:'ranger',name:'Ranger',description:'Scout ahead and fight at a distance.',focus:['ranged','accuracy','perception','evasion','speed','stamina'],weapon:'bow',look:0},
 {id:'rogue',name:'Rogue',description:'Concealment, quick strikes and dual blades.',focus:['stealth','evasion','critChance','speed','melee','accuracy'],weapon:'dagger',offhand:'dagger',look:0},
 {id:'mage',name:'Mage',description:'Fire, focus and careful mana use.',focus:['magic','mana','intellect','warding','recovery','accuracy'],weapon:'staff',look:1},
 {id:'warden',name:'Warden',description:'Mend wounds, cleanse poison and endure.',focus:['magic','recovery','warding','mana','resolve','vitality'],weapon:'wand',offhand:'focus',look:1},
 {id:'battlemage',name:'Battlemage',description:'Steel and spells in equal measure.',focus:['melee','magic','stamina','mana','vitality','warding'],weapon:'sword',offhand:'focus',look:2},
 {id:'artificer',name:'Artificer',description:'Tools, supplies and the next invention.',focus:['craft','alchemy','intellect','carry','stamina','ranged'],weapon:'hammer',offhand:'lantern',look:0},
];
export function allocation(archetype='warrior') {
 const result=Object.fromEntries(RATINGS.map(r=>[r.id,0]));
 const spec=ARCHETYPES.find(a=>a.id===archetype)||ARCHETYPES[0];
 spec.focus.forEach((id,i)=>result[id]=[12,10,8,6,6,6][i]);return result;
}
export const BIOMES = [
 {id:'arctic-tundra',name:'Arctic Tundra',short:'Frostwake',colors:[0x93aeb3,0xc2c9c4,0x627c80],resources:['frost-crystal','fur','coldwater-oil'],description:'Pale ridges, ice pools and wind-cut stone.'},
 {id:'mountain',name:'Mountain',short:'Ironreach',colors:[0x555e53,0x8a8878,0x35473c],resources:['granite','iron-ore','coal'],description:'Conifers, exposed veins and old watchtowers.'},
 {id:'desert',name:'Desert',short:'Sunspoke',colors:[0x997b4e,0xc0a174,0x68583c],resources:['glass-sand','salts','sunstone'],description:'Dry mesas and weathered sandstone.'},
 {id:'rain-forest',name:'Rain Forest',short:'Verdant Reach',colors:[0x354b36,0x6b7352,0x243d32],resources:['hardwood','resin','orchids'],description:'Wet paths, dense crowns and medicinal flowers.'},
 {id:'prairie-river-valley',name:'Prairie / River Valley',short:'Riverhome',colors:[0x66734d,0xa19a71,0x4f6042],resources:['clay','flax','grain'],description:'Reed banks, fertile grass and river clay.'},
 {id:'swampy-marshland',name:'Swampy Marshland',short:'Mirehaven',colors:[0x4b5942,0x777354,0x35463c],resources:['bog-iron','peat','fungi'],description:'Dark pools, twisted timber and reactive fungi.'},
];
export const SLOTS = [['head','Head'],['chest','Chest'],['legs','Legs'],['feet','Feet'],['hands','Hands / wrists'],['main','Main hand'],['off','Off hand']];
export const ITEMS = {
 sword:{name:'Iron sword',kind:'gear',slot:'main',weight:3,mods:{melee:3},power:4,range:2,durability:100},
 mace:{name:'Watchman’s mace',kind:'gear',slot:'main',weight:4,mods:{melee:2,block:1},power:5,range:2,durability:110},
 dagger:{name:'Riveted dagger',kind:'gear',slot:'main',off:true,weight:1,mods:{critChance:2},power:2,range:1.8,durability:80},
 bow:{name:'Ash longbow',kind:'gear',slot:'main',twoHanded:true,weight:3,mods:{ranged:4},power:4,range:9,durability:90},
 staff:{name:'Ember staff',kind:'gear',slot:'main',twoHanded:true,weight:3,mods:{magic:4,mana:2},power:2,range:2.5,durability:85},
 wand:{name:'Willow focus wand',kind:'gear',slot:'main',weight:1,mods:{magic:2,recovery:2},power:1,range:2,durability:85},
 hammer:{name:'Forge hammer',kind:'gear',slot:'main',weight:3,mods:{craft:3},power:3,range:2,durability:120},
 shield:{name:'Kite shield',kind:'gear',slot:'off',weight:3,mods:{block:5,defense:2},durability:110},
 focus:{name:'Runic focus',kind:'gear',slot:'off',weight:1,mods:{magic:2,mana:2},durability:80},
 lantern:{name:'Brass lantern',kind:'gear',slot:'off',weight:1,mods:{perception:3},durability:100},
 helm:{name:'Iron circlet',kind:'gear',slot:'head',weight:1,mods:{defense:2},durability:90},
 armor:{name:'Leather coat',kind:'gear',slot:'chest',weight:3,mods:{defense:3,fortitude:1},durability:100},
 trousers:{name:'Travel trousers',kind:'gear',slot:'legs',weight:1,mods:{evasion:1},durability:80},
 boots:{name:'Trail boots',kind:'gear',slot:'feet',weight:1,mods:{speed:1},durability:80},
 gloves:{name:'Reinforced gloves',kind:'gear',slot:'hands',weight:1,mods:{melee:1,craft:1},durability:80},
 'greatsword':{name:'Granite-forged greatsword',kind:'gear',slot:'main',twoHanded:true,weight:6,mods:{melee:7},requires:{melee:6},power:8,range:2.5,durability:130},
 tonic:{name:'Restorative tonic',kind:'consumable',weight:.2,effect:'heal',amount:55,cooldown:3000},
 ether:{name:'Mana draught',kind:'consumable',weight:.2,effect:'mana',amount:45,cooldown:3000},
 ration:{name:'Travel ration',kind:'consumable',weight:.3,effect:'fed',duration:90000,amount:2,cooldown:1000},
 antidote:{name:'Antidote',kind:'consumable',weight:.2,effect:'cleanse',cooldown:2000},
 venom:{name:'Venom flask',kind:'consumable',weight:.3,effect:'venom',duration:20000,amount:3,cooldown:5000},
 trophy:{name:'Obsidian victory trophy',kind:'decor',model:'pillar_decorated',weight:2},
 console:{name:'Rune arcade cabinet',kind:'decor',model:'wall_shelves',weight:5},
 chair:{name:'Carved chair',kind:'decor',model:'chair',weight:2},
 table:{name:'Banquet table',kind:'decor',model:'table_long_decorated_A',weight:5},
 'keep-upgrade':{name:'Reinforced keep kit',kind:'structure',weight:6,tier:2},
 'lab-kit':{name:'Alchemy laboratory kit',kind:'structure',weight:5,tier:2},
 wood:{name:'Common timber',kind:'resource',weight:.2},stone:{name:'Common stone',kind:'resource',weight:.25},
 ingot:{name:'Refined iron ingot',kind:'resource',weight:.4},cloth:{name:'Woven cloth',kind:'resource',weight:.2},
 'frost-crystal':{name:'Frost crystal',kind:'resource',weight:.25},fur:{name:'Insulating fur',kind:'resource',weight:.2},'coldwater-oil':{name:'Coldwater oil',kind:'resource',weight:.2},
 granite:{name:'Structural granite',kind:'resource',weight:.3},'iron-ore':{name:'Iron ore',kind:'resource',weight:.3},coal:{name:'Mineral coal',kind:'resource',weight:.25},
 'glass-sand':{name:'Glass sand',kind:'resource',weight:.2},salts:{name:'Mineral salts',kind:'resource',weight:.15},sunstone:{name:'Sunstone',kind:'resource',weight:.2},
 hardwood:{name:'Dense hardwood',kind:'resource',weight:.3},resin:{name:'Binding resin',kind:'resource',weight:.15},orchids:{name:'Medicinal orchids',kind:'resource',weight:.1},
 clay:{name:'River clay',kind:'resource',weight:.25},flax:{name:'Flax',kind:'resource',weight:.1},grain:{name:'Grain',kind:'resource',weight:.15},
 'bog-iron':{name:'Bog iron',kind:'resource',weight:.3},peat:{name:'Peat',kind:'resource',weight:.2},fungi:{name:'Reactive fungi',kind:'resource',weight:.1},
};
export const RECIPES = [
 {id:'ingots',name:'Smelt iron',station:'forge',inputs:{'iron-ore':3,coal:1},output:'ingot',quantity:2,duration:6000},
 {id:'bog-ingots',name:'Smelt bog iron',station:'forge',inputs:{'bog-iron':3,peat:2},output:'ingot',quantity:2,duration:6000},
 {id:'cloth',name:'Weave flax',station:'manufacturing',inputs:{flax:3},output:'cloth',quantity:2,duration:5000},
 {id:'tonics',name:'Brew restorative tonics',station:'alchemy',inputs:{orchids:2,'coldwater-oil':1},output:'tonic',quantity:3,duration:6000},
 {id:'antidotes',name:'Distill antidote',station:'alchemy',inputs:{fungi:2,salts:1},output:'antidote',quantity:3,duration:5000},
 {id:'rations',name:'Bake travel rations',station:'workbench',inputs:{grain:2,wood:1},output:'ration',quantity:4,duration:4000},
 {id:'chair',name:'Carve a chair',station:'workbench',inputs:{wood:4},output:'chair',quantity:1,duration:4000},
 {id:'console',name:'Build an arcade cabinet',station:'manufacturing',inputs:{wood:6,ingot:2,sunstone:1},output:'console',quantity:1,duration:8000},
 {id:'greatsword',name:'Forge a greatsword',station:'forge',inputs:{ingot:3,hardwood:2},output:'greatsword',quantity:1,duration:8000},
 {id:'keep-upgrade',name:'Reinforce the keep',station:'workbench',inputs:{granite:4,hardwood:4,clay:4},output:'keep-upgrade',quantity:1,duration:10000,expedition:true},
 {id:'lab-kit',name:'Build an alchemy laboratory',station:'alchemy',inputs:{'glass-sand':3,salts:2,fungi:2,'frost-crystal':2},output:'lab-kit',quantity:1,duration:10000,expedition:true},
];
export const ABILITIES = [
 {id:'strike',name:'Strike',key:'1',tag:'physical',range:2.2,stamina:3,power:10,rating:'melee',windup:300,recovery:750},
 {id:'shoot',name:'Aimed shot',key:'2',tag:'physical',range:9,stamina:5,power:12,rating:'ranged',windup:650,recovery:1000},
 {id:'ember',name:'Ember burst',key:'3',tag:'fire',range:7,mana:9,power:13,rating:'magic',windup:700,recovery:1100,area:2},
 {id:'mend',name:'Mend',key:'4',tag:'heal',range:6,mana:10,power:22,rating:'magic',windup:500,recovery:1200},
 {id:'guard',name:'Guard',key:'5',tag:'guard',range:0,stamina:5,windup:100,recovery:600,duration:6000},
 {id:'cleanse',name:'Cleanse',key:'6',tag:'cleanse',range:0,mana:8,windup:350,recovery:1500},
 {id:'conceal',name:'Conceal',key:'7',tag:'conceal',range:0,stamina:8,windup:300,recovery:1500,duration:12000},
 {id:'bash',name:'Shield bash',key:'8',tag:'physical',range:2.2,stamina:9,power:15,rating:'melee',windup:650,recovery:1400,stun:1200,unlock:{block:6}},
 {id:'venom-bite',name:'Venom bite',tag:'physical',range:2,stamina:0,power:7,rating:'melee',windup:500,recovery:1400,poison:16000},
];
export const MONSTERS = [
 {id:'sentinel',name:'Shield sentinel',sprite:'golem',behavior:'sentinel',health:120,power:5,budget:3,scale:2.7,ability:'strike',resist:'physical'},
 {id:'archer',name:'Bone archer',sprite:'archer',behavior:'ranged',health:72,power:6,budget:2,scale:2.25,ability:'shoot'},
 {id:'adept',name:'Ember adept',sprite:'adept',behavior:'mage',health:85,power:7,budget:3,scale:2.4,ability:'ember',resist:'fire'},
 {id:'stalker',name:'Cave stalker',sprite:'stalker',behavior:'stalker',health:65,power:7,budget:2,scale:2.1,ability:'strike'},
 {id:'slime',name:'Mire slime',sprite:'slime',behavior:'slime',health:75,power:4,budget:2,scale:1.65,ability:'venom-bite'},
 {id:'mimic',name:'Hoard mimic',sprite:'mimic',behavior:'mimic',health:110,power:8,budget:3,scale:2.3,ability:'strike'},
 {id:'guardian',name:'Rune guardian',sprite:'guardian',behavior:'guardian',health:230,power:9,budget:6,scale:3.6,ability:'ember',resist:'fire'},
];
export const PUZZLES = [
 {id:'memory',name:'Rune memory',description:'Repeat the revealed rune sequence.'},
 {id:'sliding',name:'Sliding seal',description:'Arrange the eight tiles and an empty space.'},
 {id:'circuit',name:'Aether circuit',description:'Rotate conduits to connect the left source to the right receiver.'},
 {id:'tactical',name:'Watchman’s gambit',description:'Collect the key and reach the gate without entering a watched square.'},
];
export const BUILD_PARTS = [
 {id:'wall',name:'Stone wall',model:'wall_cracked',kind:'structure',size:[3.2,.8],cost:{stone:3},modes:['exterior','interior']},
 {id:'broken-wall',name:'Broken wall',model:'wall_broken',kind:'structure',size:[3.2,.8],cost:{stone:2},modes:['exterior','interior']},
 {id:'pillar',name:'Pillar',model:'pillar_decorated',kind:'structure',size:[1.3,1.3],cost:{stone:2},modes:['exterior','interior']},
 {id:'floor',name:'Stone floor',model:'floor_tile_large',kind:'structure',size:[3.2,3.2],cost:{stone:1},modes:['exterior','interior'],walkable:true},
 {id:'gate',name:'Open gate',model:'gate',kind:'structure',size:[4,1],cost:{stone:5,wood:2},modes:['exterior'],walkable:true},
 {id:'keep',name:'Keep structure',model:'keep',kind:'structure',size:[7,5],cost:{stone:8,wood:6},modes:['exterior'],portal:'keep'},
 {id:'well',name:'Dungeon well',model:'well',kind:'structure',size:[2,2],cost:{stone:4},modes:['exterior'],portal:'dungeon'},
 {id:'door',name:'Linked doorway',model:'door',kind:'structure',size:[1.8,.7],cost:{wood:2},modes:['interior'],walkable:true,portal:'linked'},
 {id:'workbench',name:'Crafting bench',model:'table_long_decorated_A',kind:'station',size:[2.5,1.5],cost:{wood:4},modes:['exterior']},
 {id:'forge',name:'Forge',model:'forge',kind:'station',size:[2,2],cost:{stone:4,wood:2},modes:['exterior']},
 {id:'alchemy',name:'Alchemy bench',model:'table_long_decorated_A',kind:'station',size:[2.5,1.5],cost:{wood:4,stone:2},modes:['exterior']},
 {id:'manufacturing',name:'Manufacturing station',model:'table_long_decorated_A',kind:'station',size:[3,1.5],cost:{wood:5,stone:2},modes:['exterior']},
 {id:'chest',name:'Ordinary chest',model:'chest',kind:'container',size:[1.5,1],cost:{wood:3},modes:['exterior','interior']},
 {id:'torch',name:'Brazier',model:'brazier',kind:'light',size:[.7,.7],cost:{wood:1},modes:['exterior','interior']},
 {id:'display',name:'Display pedestal',model:'pillar_decorated',kind:'display',size:[1,1],cost:{stone:2},modes:['interior']},
 {id:'arcade',name:'Arcade console',model:'wall_shelves',kind:'possession',item:'console',size:[1.5,.8],cost:{},modes:['interior']},
 {id:'chair',name:'Chair',model:'chair',kind:'possession',item:'chair',size:[.8,.8],cost:{},modes:['interior']},
 {id:'table',name:'Table',model:'table_long_decorated_A',kind:'possession',item:'table',size:[2.5,1.5],cost:{},modes:['interior']},
 {id:'trap',name:'Escape trap',model:'floor_tile_grate',kind:'trap',size:[2,2],cost:{stone:2,wood:1},modes:['interior'],walkable:true},
 {id:'monster',name:'Monster encounter',model:'monster',kind:'spawn',size:[1,1],cost:{},modes:['interior'],walkable:true},
];
export const lookup = (list,id) => list.find(x=>x.id===id);
