/* NEBULA EDGE - main three engine */
import * as THREE from "three";

export type WeaponType = "pulse"|"scatter"|"lance"|"swarm";
export type EnemyType = "dart"|"slasher"|"gunner"|"weaver"|"boss1"|"boss2";

export interface GameAPI {
  dispose: ()=>void;
  startRun: ()=>void;
  pause: (p:boolean)=>void;
  input: {
    keys: Record<string,boolean>;
    mouse: {x:number;y:number;down:boolean};
    dash: ()=>void;
    weapon: (n:WeaponType)=>void;
  };
  getStats: ()=>{score:number;credits:number;combo:number;kills:number;sector:number;health:number;shield:number;energy:number};
  buyUpgrade: (id:string)=>boolean;
  getUpgrades: ()=>Record<string,number>;
}

export function createNebulaGame(
  mount: HTMLDivElement,
  onState: (s:any)=>void
): GameAPI {
  // ---- scene
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x05020f, 0.0065);

  const camera = new THREE.PerspectiveCamera(74, mount.clientWidth/mount.clientHeight, 0.1, 2800);
  const renderer = new THREE.WebGLRenderer({ antialias:true, powerPreference:"high-performance" });
  renderer.setSize(mount.clientWidth, mount.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x04030a, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  mount.appendChild(renderer.domElement);

  // lights
  scene.add(new THREE.AmbientLight(0x445588, 0.75));
  const keyLight = new THREE.DirectionalLight(0xffe8d4, 1.35);
  keyLight.position.set(8,14,7);
  scene.add(keyLight);
  const rim = new THREE.DirectionalLight(0x55aaff, 0.9);
  rim.position.set(-10, 2, -6);
  scene.add(rim);
  const fill = new THREE.PointLight(0xff4a9b, 4.2, 90, 2);
  fill.position.set(0,0,-9);
  scene.add(fill);

  // ----- deep space backdrop
  // star layers
  function makeStars(count:number, spread:number, size:number, col:number){
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count*3);
    const cols = new Float32Array(count*3);
    const c = new THREE.Color(col);
    for(let i=0;i<count;i++){
      pos[i*3] = (Math.random()-0.5)*spread;
      pos[i*3+1] = (Math.random()-0.5)*spread*0.55;
      pos[i*3+2] = -10 - Math.random()*spread*1.2;
      const v = 0.75 + Math.random()*0.35;
      cols[i*3] = c.r*v; cols[i*3+1] = c.g*v; cols[i*3+2] = c.b*v;
    }
    g.setAttribute("position", new THREE.BufferAttribute(pos,3));
    g.setAttribute("color", new THREE.BufferAttribute(cols,3));
    const m = new THREE.PointsMaterial({ size, vertexColors:true, transparent:true, opacity:0.94, sizeAttenuation:true, blending:THREE.AdditiveBlending });
    return new THREE.Points(g,m);
  }
  const starA = makeStars(1600, 640, 1.15, 0xbadfff);
  const starB = makeStars(1100, 420, 0.86, 0xffc6f5);
  const starC = makeStars(720, 280, 0.58, 0xaefbe9);
  scene.add(starA, starB, starC);

  // dust lanes (speed streaks)
  const dustGeo = new THREE.BufferGeometry();
  const dustCount = 640;
  const dustPos = new Float32Array(dustCount*3);
  for(let i=0;i<dustCount;i++){
    dustPos[i*3] = (Math.random()-0.5)*48;
    dustPos[i*3+1] = (Math.random()-0.5)*30;
    dustPos[i*3+2] = -Math.random()*230;
  }
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos,3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color:0x7fd6ff, size:0.22, transparent:true, opacity:0.55 }));
  scene.add(dust);

  // distant planets
  function planet(radius:number, col1:number, col2:number, x:number,y:number,z:number){
    const g = new THREE.SphereGeometry(radius, 52, 52);
    const mat = new THREE.MeshStandardMaterial({
      color: col1,
      emissive: col2,
      emissiveIntensity: 0.18,
      roughness: 0.78,
      metalness: 0.05
    });
    const m = new THREE.Mesh(g, mat);
    m.position.set(x,y,z);
    // atmosphere glow
    const atmo = new THREE.Mesh(
      new THREE.SphereGeometry(radius*1.105,32,32),
      new THREE.MeshBasicMaterial({ color: col2, transparent:true, opacity:0.085, side:THREE.BackSide })
    );
    m.add(atmo);
    return m;
  }
  const iceWorld = planet(19, 0x79d6ff, 0x1768ff, -115, 36, -250);
  const emberWorld = planet(13, 0xff7a58, 0xff2f00, 128, -20, -200);
  const voidMoon = planet(7.5, 0x9ea7c8, 0x3b2d6a, 44, 52, -310);
  scene.add(iceWorld, emberWorld, voidMoon);

  // ring station
  const ringGeo = new THREE.TorusGeometry(62, 1.35, 16, 128);
  const ringMat = new THREE.MeshStandardMaterial({ color:0xffeaa7, emissive:0xffa44a, emissiveIntensity:0.43, metalness:0.7, roughness:0.35 });
  const hyperRing = new THREE.Mesh(ringGeo, ringMat);
  hyperRing.position.set(0, -9, -420);
  hyperRing.rotation.x = Math.PI/2.23;
  scene.add(hyperRing);
  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(44,0.6,12,96),
    new THREE.MeshStandardMaterial({ color:0x64faff, emissive:0x00d1ff, emissiveIntensity:0.65, metalness:0.6, roughness:0.25 })
  );
  innerRing.position.copy(hyperRing.position);
  innerRing.position.z += 1.2;
  innerRing.rotation.x = hyperRing.rotation.x;
  scene.add(innerRing);

  // grid flight lane subtle
  const grid = new THREE.GridHelper(220, 36, 0x1a2a49, 0x141c33);
  // @ts-ignore
  grid.material.opacity = 0.18;
  // @ts-ignore
  grid.material.transparent = true;
  grid.position.y = -18;
  grid.position.z = -60;
  scene.add(grid);

  // ----- player ship "Viper-N7"
  const ship = new THREE.Group();
  // fuselage
  const fuselage = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.52, 3.05, 10),
    new THREE.MeshStandardMaterial({ color:0xf4faff, metalness:0.66, roughness:0.32, emissive:0x00344a, emissiveIntensity:0.18 })
  );
  fuselage.rotation.x = Math.PI/2;
  fuselage.position.z = -0.15;
  ship.add(fuselage);
  // nose spike
  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(0.23, 0.95, 10),
    new THREE.MeshStandardMaterial({ color:0x84ffff, emissive:0x00eaff, emissiveIntensity:0.72, metalness:0.5, roughness:0.2 })
  );
  nose.rotation.x = -Math.PI/2;
  nose.position.z = -1.96;
  ship.add(nose);
  // side wings
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0,0);
  wingShape.lineTo(2.1,0.05);
  wingShape.lineTo(1.45,-0.72);
  wingShape.lineTo(0.15,-0.12);
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth:0.058, bevelEnabled:false });
  wingGeo.rotateX(Math.PI/2);
  const wingMat = new THREE.MeshStandardMaterial({ color:0xb7f5ff, metalness:0.78, roughness:0.27, emissive:0x005e6b, emissiveIntensity:0.34 });
  const wingL = new THREE.Mesh(wingGeo, wingMat);
  wingL.position.set(-0.22,0,0.12);
  const wingR = wingL.clone();
  wingR.position.x = 0.22;
  wingR.scale.x = -1;
  ship.add(wingL, wingR);
  // tail fins
  const tailFin = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.74, 0.66),
    new THREE.MeshStandardMaterial({ color:0x91eeff, emissive:0x00728e, emissiveIntensity:0.34 })
  );
  tailFin.position.set(0,0.48,0.87);
  ship.add(tailFin);
  // cockpit glass
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(0.39, 20, 20, 0, Math.PI*2, 0, Math.PI*0.6),
    new THREE.MeshPhysicalMaterial({ color:0x7defff, transmission:0.56, thickness:0.9, roughness:0.07, emissive:0x00b8ff, emissiveIntensity:0.46, transparent:true, opacity:0.95 })
  );
  canopy.position.set(0,0.23,-0.66);
  canopy.rotation.x = Math.PI;
  ship.add(canopy);
  // engines
  function engine(x:number){
    const g = new THREE.Group();
    const thr = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22,0.3,0.62,18),
      new THREE.MeshStandardMaterial({ color:0x161d2b, metalness:0.9, roughness:0.3 })
    );
    thr.rotation.x = Math.PI/2;
    g.add(thr);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.25,16,16), new THREE.MeshBasicMaterial({ color:0xff7a2a, transparent:true, opacity:0.98 }));
    glow.position.z = 0.46;
    glow.scale.set(0.86,0.86,1.55);
    // @ts-ignore
    g.glow = glow;
    g.add(glow);
    const flare = new THREE.Mesh(new THREE.ConeGeometry(0.31, 1.15, 14), new THREE.MeshBasicMaterial({ color:0xffb24a, transparent:true, opacity:0.42, blending:THREE.AdditiveBlending }));
    flare.rotation.x = Math.PI;
    flare.position.z = 0.92;
    // @ts-ignore
    g.flare = flare;
    g.add(flare);
    g.position.set(x, -0.12, 0.95);
    return g;
  }
  const engL = engine(-0.62);
  const engR = engine(0.62);
  ship.add(engL, engR);
  // weapons pods
  const podMat = new THREE.MeshStandardMaterial({ color:0xffb4ef, emissive:0xff2d91, emissiveIntensity:0.54 });
  [-1.2,1.2].forEach(px=>{
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.078,0.078,0.58,8), podMat);
    pod.rotation.x = Math.PI/2;
    pod.position.set(px,0.04,-0.34);
    ship.add(pod);
  });

  // shield bubble
  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.95, 32, 20),
    new THREE.MeshBasicMaterial({ color:0x63f6ff, transparent:true, opacity:0, side:THREE.BackSide, blending:THREE.AdditiveBlending })
  );
  ship.add(shieldMesh);

  ship.position.set(0,0,6.5);
  scene.add(ship);

  // engine trails
  const trailCount = 26;
  const trailLpos:THREE.Vector3[] = Array.from({length:trailCount},()=>new THREE.Vector3());
  const trailRpos:THREE.Vector3[] = Array.from({length:trailCount},()=>new THREE.Vector3());
  const trailLGeo = new THREE.BufferGeometry();
  const trailRGeo = new THREE.BufferGeometry();
  trailLGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(trailCount*3),3));
  trailRGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(trailCount*3),3));
  const trailMat = new THREE.LineBasicMaterial({ color:0xff9a55, transparent:true, opacity:0.9 });
  const trailL = new THREE.Line(trailLGeo, trailMat);
  const trailR = new THREE.Line(trailRGeo, trailMat.clone());
  // @ts-ignore
  trailR.material.color.setHex(0xffc06a);
  scene.add(trailL, trailR);

  // ---- game state
  const keys: Record<string,boolean> = {};
  const mouse = { x:0, y:0, down:false };

  const upgrades = {
    hull: 0, engines:0, shieldCap:0, weaponCore:0, drones:0
  };
  // persistent credits bank in closure
  let creditBank = parseInt(localStorage.getItem("nebula_credits")||"0",10) || 0;

  type Bullet = { mesh:THREE.Mesh; vel:THREE.Vector3; life:number; dmg:number; pierce:number };
  type EShot = { mesh:THREE.Mesh; vel:THREE.Vector3; life:number };
  type Rock = { mesh:THREE.Mesh; vel:THREE.Vector3; rot:THREE.Vector3; r:number; hp:number; tier:number };
  type Foe = { mesh:THREE.Group; vel:THREE.Vector3; hp:number; type:EnemyType; cd:number; t:number; sway:number };
  type ParticleEx = { mesh:THREE.Mesh; vel:THREE.Vector3; life:number; max:number; rot:THREE.Vector3 };
  type Pickup = { mesh:THREE.Mesh; kind:"hp"|"shield"|"energy"|"credit"|"overdrive"; life:number; bob:number };

  const bullets: Bullet[] = [];
  const eShots: EShot[] = [];
  const rocks: Rock[] = [];
  const foes: Foe[] = [];
  const boom: ParticleEx[] = [];
  const pickups: Pickup[] = [];

  let running = false;
  let paused = false;
  let score = 0;
  let credits = creditBank;
  let combo = 0;
  let comboTimer = 0;
  let kills = 0;
  let sector = 1;
  let wave = 0;
  let waveTimer = 2.8;
  let bossActive: Foe | null = null;

  let health = 120;
  let maxHealth = 120;
  let shield = 45;
  let maxShield = 45;
  let energy = 100;
  let invuln = 0;
  let dashCd = 0;
  let weapon: WeaponType = "pulse";
  let overdrive = 0;
  let heat = 0;

  // movement vectors
  const vel = new THREE.Vector3();
  const targetPos = new THREE.Vector3(0,0,6.5);
  const camTarget = new THREE.Vector3(0,3.2,13.6);

  // audio synth tiny
  let audioCtx: AudioContext | null = null;
  function blip(freq:number, type: OscillatorType="square", t=0.085, vol=0.14){
    try{
      audioCtx = audioCtx || new (window.AudioContext || (window as any).webkitAudioContext)();
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.value = vol;
      o.connect(g); g.connect(audioCtx.destination);
      o.start();
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + t);
      o.stop(audioCtx.currentTime + t + 0.01);
    }catch{}
  }

  // --- helpers
  function spawnRock(z:number, tier=2){
    const rad = tier===3 ? 1.9+Math.random()*1.25 : tier===2 ? 1.08+Math.random()*0.8 : 0.46+Math.random()*0.33;
    const geo = new THREE.IcosahedronGeometry(rad, tier>1?0:1);
    const p = geo.attributes.position;
    for(let i=0;i<p.count;i++){
      const vx=p.getX(i), vy=p.getY(i), vz=p.getZ(i);
      const d = 0.74 + Math.random()*0.58;
      p.setXYZ(i, vx*d, vy*d, vz*d);
    }
    geo.computeVertexNormals();
    const hue = 0.065 + Math.random()*0.09;
    const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(hue,0.54,0.41), roughness:0.86, metalness:0.07, flatShading:true });
    const m = new THREE.Mesh(geo, mat);
    m.position.set((Math.random()-0.5)*32, (Math.random()-0.5)*18, z);
    scene.add(m);
    rocks.push({
      mesh:m,
      vel: new THREE.Vector3((Math.random()-0.5)*0.018, (Math.random()-0.5)*0.018, 0.22+Math.random()*0.18+sector*0.017),
      rot: new THREE.Vector3((Math.random()-0.5)*0.032, (Math.random()-0.5)*0.032, (Math.random()-0.5)*0.028),
      r: rad,
      hp: tier* (tier===3?3: tier===2?2:1),
      tier
    });
  }

  function spawnFoe(type:EnemyType, z = -98){
    const g = new THREE.Group();
    let hp = 4;
    if(type==="dart"){
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.46,1.32,5), new THREE.MeshStandardMaterial({ color:0xff4d6f, emissive:0xb7002d, emissiveIntensity:0.48, metalness:0.45, roughness:0.44 }));
      body.rotation.x = Math.PI;
      g.add(body);
      const w = new THREE.Mesh(new THREE.BoxGeometry(1.56,0.055,0.38), new THREE.MeshStandardMaterial({ color:0xff88a5, emissive:0xff2350, emissiveIntensity:0.3 }));
      w.position.z = 0.12;
      g.add(w);
      hp = 3;
    } else if(type==="slasher"){
      const b = new THREE.Mesh(new THREE.OctahedronGeometry(0.72), new THREE.MeshStandardMaterial({ color:0xffda5c, emissive:0xbc6a00, emissiveIntensity:0.48, flatShading:true }));
      g.add(b);
      const sp = new THREE.Mesh(new THREE.TorusGeometry(1.06,0.085,8,22), new THREE.MeshStandardMaterial({ color:0xfff0b8, emissive:0xffb500, emissiveIntensity:0.52 }));
      sp.rotation.x = Math.PI/2;
      g.add(sp);
      hp = 6;
    } else if(type==="gunner"){
      const core = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68), new THREE.MeshStandardMaterial({ color:0x7d7dff, emissive:0x2b2ddb, emissiveIntensity:0.55 }));
      g.add(core);
      for(let i=0;i<3;i++){
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16,0.16,0.95), new THREE.MeshStandardMaterial({ color:0xa8b8ff, emissive:0x446aff, emissiveIntensity:0.34 }));
        arm.position.set(Math.cos(i*2.094)*0.82, Math.sin(i*2.094)*0.82, 0.22);
        arm.lookAt(0,0,-2);
        g.add(arm);
      }
      hp = 9;
    } else if(type==="weaver"){
      const c = new THREE.Mesh(new THREE.TetrahedronGeometry(0.72), new THREE.MeshStandardMaterial({ color:0x5dffc7, emissive:0x00966d, emissiveIntensity:0.6 }));
      g.add(c);
      hp = 5;
    } else if(type==="boss1"){
      // Carrier Wraith
      const hull = new THREE.Mesh(new THREE.CylinderGeometry(1.25,2.95,4.4,6), new THREE.MeshStandardMaterial({ color:0xff446e, emissive:0x92102d, emissiveIntensity:0.55, metalness:0.52, roughness:0.33, flatShading:true }));
      hull.rotation.x = Math.PI/2;
      g.add(hull);
      for(let r=0;r<2;r++){
        const ring = new THREE.Mesh(new THREE.TorusGeometry(2.05 + r*0.66,0.15,12,48), new THREE.MeshStandardMaterial({ color:0xffcc35, emissive:0xff7a00, emissiveIntensity:0.68 }));
        ring.rotation.x = Math.PI/2;
        ring.position.z = -0.3 + r*0.8;
        g.add(ring);
      }
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.66,18,18), new THREE.MeshBasicMaterial({ color:0xffee88 }));
      eye.position.z = -2.35;
      g.add(eye);
      hp = 120 + sector*18;
      g.scale.setScalar(1.22);
    } else if(type==="boss2"){
      const segCount = 7;
      for(let s=0;s<segCount;s++){
        const seg = new THREE.Mesh(
          new THREE.SphereGeometry(1.02 - s*0.085, 18, 18),
          new THREE.MeshStandardMaterial({ color: 0x9b6cff, emissive: 0x491fda, emissiveIntensity:0.64, metalness:0.35, roughness:0.41 })
        );
        seg.position.z = s * 1.18;
        g.add(seg);
      }
      hp = 190 + sector*26;
      g.scale.setScalar(1.12);
    }
    g.position.set((Math.random()-0.5)*21, (Math.random()-0.5)*11, z);
    scene.add(g);
    foes.push({
      mesh:g, vel: new THREE.Vector3(0,0,0.11 + Math.random()*0.075),
      hp, type, cd: 0.8 + Math.random()*1.2, t: Math.random()*6.3, sway: (Math.random()-0.5)*0.9
    });
    if(type==="boss1"||type==="boss2") bossActive = foes[foes.length-1];
  }

  function addBoom(pos:THREE.Vector3, color:number, n=18, spread=0.36){
    for(let i=0;i<n;i++){
      const geo = new THREE.SphereGeometry(0.07 + Math.random()*0.14, 6,6);
      const mat = new THREE.MeshBasicMaterial({ color, transparent:true, opacity:1, blending:THREE.AdditiveBlending });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      scene.add(mesh);
      const v = new THREE.Vector3((Math.random()-0.5)*spread, (Math.random()-0.5)*spread, (Math.random()-0.5)*spread);
      boom.push({ mesh, vel:v, life:0.72+Math.random()*0.58, max:0.72+Math.random()*0.58, rot: new THREE.Vector3(Math.random()*0.22, Math.random()*0.22, Math.random()*0.22)});
    }
  }

  function makePickup(pos:THREE.Vector3, kind:Pickup["kind"]){
    const colors:{ [k in Pickup["kind"]]: number } = { hp:0x42ffa5, shield:0x51e0ff, energy:0xffd14a, credit:0xfff19a, overdrive:0xff5fb5 };
    const shape = kind==="credit"
      ? new THREE.OctahedronGeometry(0.44,0)
      : new THREE.IcosahedronGeometry(0.41,0);
    const mesh = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ color: colors[kind], emissive: colors[kind], emissiveIntensity:0.72, metalness:0.26, roughness:0.32 }));
    mesh.position.copy(pos);
    scene.add(mesh);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.53,0.60,28), new THREE.MeshBasicMaterial({ color:colors[kind], side:THREE.DoubleSide, transparent:true, opacity:0.42 }));
    ring.rotation.x = Math.PI/2;
    mesh.add(ring);
    pickups.push({ mesh, kind, life:13, bob:Math.random()*6.3 });
  }

  function fireWeapon(){
    const wCore = 1 + upgrades.weaponCore*0.19;
    const drainMap:Record<WeaponType,number> = { pulse:3.5, scatter:6.2, lance:12, swarm:5.5 };
    if(energy < drainMap[weapon]*0.5 && overdrive<=0) return;
    if(heat > 94) return;
    const spreadBullet = (ox:number, oz:number, vx:number, vz:number, dmg:number, color:number, size=0.095) => {
      const geo = new THREE.CylinderGeometry(size, size, 0.95, 7);
      geo.rotateX(Math.PI/2);
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color }));
      mesh.position.set(ship.position.x + ox, ship.position.y, ship.position.z + oz);
      scene.add(mesh);
      bullets.push({ mesh, vel:new THREE.Vector3(vx,0, vz), life:1.9, dmg, pierce: weapon==="lance"?3:0 });
    };
    if(weapon==="pulse"){
      const d = 2.6 * wCore;
      spreadBullet(-1.22, -0.84, 0, -1.26, d, 0x7bfaff);
      spreadBullet( 1.22, -0.84, 0, -1.26, d, 0x7bfaff);
      heat += 5.1;
      energy -= drainMap.pulse * (overdrive>0?0.33:1);
      blip(740,"square",0.066,0.13);
    } else if(weapon==="scatter"){
      const d = 1.55 * wCore;
      for(let s=-2;s<=2;s++){
        spreadBullet(s*0.24, -0.6, s*0.088, -1.1, d, 0xffc8ff);
      }
      heat += 8.4;
      energy -= drainMap.scatter;
      blip(560,"sawtooth",0.094,0.12);
    } else if(weapon==="lance"){
      const d = 9.5 * wCore;
      spreadBullet(0, -1.36, 0, -1.78, d, 0xffffff, 0.15);
      heat += 20;
      energy -= drainMap.lance;
      blip(180,"sawtooth",0.21,0.18);
      // visual lance
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07,0.07,30,8),
        new THREE.MeshBasicMaterial({ color:0xffffff, transparent:true, opacity:0.74, blending:THREE.AdditiveBlending })
      );
      beam.rotation.x = Math.PI/2;
      beam.position.copy(ship.position);
      beam.position.z -= 15;
      scene.add(beam);
      setTimeout(()=>scene.remove(beam),90);
    } else if(weapon==="swarm"){
      // 2 lock-seeking micro missiles
      let targets = foes.filter(f=>f.mesh.position.z < ship.position.z).sort((a,b)=>ship.position.distanceTo(a.mesh.position)-ship.position.distanceTo(b.mesh.position)).slice(0,2);
      if(targets.length===0) targets = [{ mesh:{ position: new THREE.Vector3(ship.position.x, ship.position.y, ship.position.z-44)} } as any, targets[0]].filter(Boolean);
      targets.forEach((tg,i)=>{
        const side = i===0?-0.9:0.9;
        spreadBullet(side, -0.2, (tg as any).mesh?((tg.mesh.position.x - ship.position.x)*0.018):0, -0.9, 3.7*wCore, 0xff6bdb, 0.15);
      });
      heat += 7.2;
      energy -= drainMap.swarm;
      blip(910,"triangle",0.07,0.13);
    }
  }

  function dash(){
    if(dashCd>0 || energy < 19) return;
    const dir = vel.clone();
    if(dir.length()<0.2){
      dir.set(mouse.x*0.75, mouse.y*0.56, 0);
    }
    dir.normalize().multiplyScalar(10.6);
    vel.add(dir);
    dashCd = 1.05 - upgrades.engines*0.11;
    energy -= 19;
    invuln = 0.35;
    blip(220,"sawtooth",0.16,0.17);
    addBoom(ship.position.clone().add(new THREE.Vector3(0,0,0.9)), 0xaefdff, 16, 0.52);
  }

  // wave spawner
  function nextWave(){
    wave++;
    if(wave % 5 === 0 && sector < 5){
      sector++;
    }
    const eCount = 3 + Math.min(7, Math.floor(wave*0.9)) + sector;
    const types: EnemyType[] = ["dart","slasher","gunner","weaver"];
    for(let i=0;i<eCount;i++){
      const t = types[Math.floor(Math.random()*Math.min(types.length, 1+Math.floor(wave/3)))];
      setTimeout(()=> running && spawnFoe(t, -92 - Math.random()*34), i*390);
    }
    // rock field
    for(let r=0;r<6+sector*2;r++) spawnRock(-36 - Math.random()*118, Math.random()<0.25?3:2);
    // boss check
    if(wave % 7 === 0){
      setTimeout(()=> running && !bossActive && spawnFoe(sector%2? "boss1":"boss2", -135), 2300);
    }
  }

  function resetRun(){
    [...bullets, ...eShots].forEach(b=>scene.remove(b.mesh));
    bullets.length=0; eShots.length=0;
    foes.forEach(f=>scene.remove(f.mesh)); foes.length=0;
    rocks.forEach(r=>scene.remove(r.mesh)); rocks.length=0;
    boom.forEach(b=>scene.remove(b.mesh)); boom.length=0;
    pickups.forEach(p=>scene.remove(p.mesh)); pickups.length=0;
    bossActive=null;
    score=0; kills=0; combo=0; comboTimer=0; wave=0; sector=1;
    maxHealth = 120 + upgrades.hull*24;
    maxShield = 45 + upgrades.shieldCap*18;
    health = maxHealth; shield = maxShield;
    energy = 100;
    heat=0; overdrive=0;
    ship.position.set(0,0,6.5); vel.set(0,0,0);
    waveTimer = 1.1;
  }

  function startRun(){
    resetRun();
    running = true;
    paused = false;
    // seed field
    for(let i=0;i<14;i++) spawnRock(-20 - Math.random()*120, Math.random()<0.33?3:2);
    onState({ phase:"playing" });
  }

  // input
  function onKey(e:KeyboardEvent, down:boolean){
    keys[e.key.toLowerCase()] = down;
    if(!down) return;
    if(e.code==="Digit1") weapon="pulse";
    if(e.code==="Digit2") weapon="scatter";
    if(e.code==="Digit3") weapon="lance";
    if(e.code==="Digit4") weapon="swarm";
    if(e.key==="Shift") dash();
    if(e.key.toLowerCase()==="q"){ // barrel roll left
      ship.rotation.z = -Math.PI*1.9;
      invuln = Math.max(invuln, 0.42);
      blip(420,"triangle",0.12,0.16);
    }
    if(e.key.toLowerCase()==="e"){
      ship.rotation.z = Math.PI*1.9;
      invuln = Math.max(invuln, 0.42);
      blip(420,"triangle",0.12,0.16);
    }
    if(e.key===" "){ e.preventDefault(); }
    if(e.key==="p"||e.key==="Escape"){
      paused = !paused;
      onState({ paused });
    }
  }
  const kd = (e:KeyboardEvent)=>onKey(e,true);
  const ku = (e:KeyboardEvent)=>onKey(e,false);
  window.addEventListener("keydown", kd);
  window.addEventListener("keyup", ku);
  const mm = (ev:MouseEvent)=>{
    const r = renderer.domElement.getBoundingClientRect();
    mouse.x = ((ev.clientX - r.left)/r.width)*2 -1;
    mouse.y = -(((ev.clientY - r.top)/r.height)*2 -1);
  };
  const mdown = ()=>{ mouse.down = true; };
  const mup = ()=>{ mouse.down=false; };
  renderer.domElement.addEventListener("mousemove", mm);
  renderer.domElement.addEventListener("mousedown", mdown);
  window.addEventListener("mouseup", mup);

  const onResize = ()=>{
    camera.aspect = mount.clientWidth / mount.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(mount.clientWidth, mount.clientHeight);
  };
  window.addEventListener("resize", onResize);

  // main loop
  const clock = new THREE.Clock();
  let raf=0;
  let fireCd=0;
  const update = ()=>{
    raf = requestAnimationFrame(update);
    const dt = Math.min(clock.getDelta(), 0.033);

    // parallax space
    starA.position.z += dt*1.4; if(starA.position.z>25) starA.position.z-=95;
    starB.position.z += dt*2.8; if(starB.position.z>25) starB.position.z-=95;
    starC.position.z += dt*4.9; if(starC.position.z>25) starC.position.z-=95;
    const dAttr = dustGeo.attributes.position as THREE.BufferAttribute;
    for(let i=0;i<dustCount;i++){
      let z = dAttr.getZ(i) + dt*36;
      if(z>12){ z = -230; dAttr.setX(i,(Math.random()-0.5)*46); dAttr.setY(i,(Math.random()-0.5)*28); }
      dAttr.setZ(i,z);
    }
    dAttr.needsUpdate = true;

    iceWorld.rotation.y += dt*0.018;
    emberWorld.rotation.y -= dt*0.027;
    voidMoon.rotation.y += dt*0.032;
    hyperRing.rotation.z += dt*0.11;
    innerRing.rotation.z -= dt*0.22;

    // engine visual
    const engPower = running ? 0.82 + Math.random()*0.44 : 0.48;
    [engL, engR].forEach(e=>{
      const gl:any = (e as any).glow;
      if(gl){ gl.scale.setScalar(0.9 + engPower*0.5); gl.material.opacity = 0.72 + Math.random()*0.28; }
      const fl:any = (e as any).flare;
      if(fl){ fl.scale.y = 0.85 + engPower*0.72; fl.material.opacity = 0.31 + Math.random()*0.22; }
    });

    if(running && !paused){
      // movement
      const accel = 38 + upgrades.engines*7.5;
      const mx = mouse.x; const my = mouse.y;
      let ax=0, ay=0;
      if(keys["a"]||keys["arrowleft"]) ax -= 1;
      if(keys["d"]||keys["arrowright"]) ax += 1;
      if(keys["w"]||keys["arrowup"]) ay += 1;
      if(keys["s"]||keys["arrowdown"]) ay -= 1;
      targetPos.x = mx * (13.5 + upgrades.engines*1.1);
      targetPos.y = my * (7.8 + upgrades.engines*0.55);
      ax += (targetPos.x - ship.position.x)*0.95;
      ay += (targetPos.y - ship.position.y)*0.95;
      vel.x += ax * accel * dt * 0.14;
      vel.y += ay * accel * dt * 0.14;
      vel.x *= Math.pow(0.012, dt);
      vel.y *= Math.pow(0.012, dt);
      ship.position.x += vel.x * dt;
      ship.position.y += vel.y * dt;
      ship.position.x = Math.max(-16.6, Math.min(16.6, ship.position.x));
      ship.position.y = Math.max(-9.2, Math.min(9.2, ship.position.y));

      // bank / pitch
      ship.rotation.z = THREE.MathUtils.lerp(ship.rotation.z, -vel.x*0.086 - mx*0.48, dt*9);
      ship.rotation.x = THREE.MathUtils.lerp(ship.rotation.x, vel.y*0.063 + my*0.34, dt*9);

      // camera spring
      camTarget.x = ship.position.x * 0.26;
      camTarget.y = 2.6 + ship.position.y * 0.31;
      camera.position.lerp(camTarget, dt*5.2);
      camera.lookAt(ship.position.x*0.66, ship.position.y*0.66, ship.position.z - 5.5);

      // fire
      fireCd -= dt;
      const fireRate = weapon==="lance"?0.36 : weapon==="scatter"?0.21 : weapon==="swarm"?0.34 : 0.116 - upgrades.weaponCore*0.0095;
      if((mouse.down || keys[" "] || keys["spacebar"]) && fireCd <= 0){
        fireWeapon();
        fireCd = fireRate * (overdrive>0?0.52:1);
      }

      // systems tick
      heat = Math.max(0, heat - dt * (25 + upgrades.weaponCore*4.2));
      energy = Math.min(100, energy + dt * (13 + upgrades.weaponCore*2.1));
      if(shield < maxShield) shield = Math.min(maxShield, shield + dt * (7.8 + upgrades.shieldCap*1.35));
      if(invuln>0) invuln -= dt;
      if(dashCd>0) dashCd -= dt;
      if(overdrive>0){ overdrive -= dt; energy = Math.min(100, energy + dt*35); }
      if(comboTimer>0){ comboTimer-=dt; if(comboTimer<=0) combo=0; }

      // wave progression
      waveTimer -= dt;
      if(waveTimer<=0 && foes.filter(f=>f.type!=="boss1"&&f.type!=="boss2").length < 2 && !bossActive){
        nextWave();
        waveTimer = 7.4 + Math.random()*2.3;
      }

      // update bullets
      for(let i=bullets.length-1;i>=0;i--){
        const b = bullets[i];
        b.mesh.position.addScaledVector(b.vel, dt*60);
        b.life -= dt;
        // light swarm homing
        if(weapon==="swarm" && foes.length){
          const tgt = foes.reduce((best,f)=> {
            const db = b.mesh.position.distanceToSquared(f.mesh.position);
            const dcb = best? b.mesh.position.distanceToSquared(best.mesh.position) : 9e9;
            return db < dcb ? f : best;
          }, null as Foe|null);
          if(tgt){
            const dir = tgt.mesh.position.clone().sub(b.mesh.position).normalize().multiplyScalar(dt*7.2);
            b.vel.add(dir);
            const sp = b.vel.length();
            b.vel.normalize().multiplyScalar(Math.min(sp, 1.85));
          }
        }
        if(b.life<=0 || b.mesh.position.z < -190){
          scene.remove(b.mesh); bullets.splice(i,1);
        }
      }

      // enemy shots
      for(let i=eShots.length-1;i>=0;i--){
        const s = eShots[i];
        s.mesh.position.addScaledVector(s.vel, dt*60);
        s.life -= dt;
        if(invuln<=0 && s.mesh.position.distanceTo(ship.position) < 1.26){
          const dmg = 9 + sector*1.2;
          if(shield>0){ shield -= dmg*1.22; if(shield<0){ health+=shield; shield=0; } } else { health -= dmg; }
          invuln=0.58;
          addBoom(s.mesh.position, 0xff5d8b, 12, 0.35);
          scene.remove(s.mesh); eShots.splice(i,1);
          continue;
        }
        if(s.life<=0 || s.mesh.position.z > 16){ scene.remove(s.mesh); eShots.splice(i,1); }
      }

      // rocks
      for(let i=rocks.length-1;i>=0;i--){
        const r = rocks[i];
        r.mesh.position.add(r.vel);
        r.mesh.rotation.x += r.rot.x;
        r.mesh.rotation.y += r.rot.y;
        r.mesh.rotation.z += r.rot.z;
        // bullet hits
        for(let j=bullets.length-1;j>=0;j--){
          const b = bullets[j];
          if(r.mesh.position.distanceTo(b.mesh.position) < r.r + 0.35){
            r.hp -= b.dmg;
            addBoom(b.mesh.position, 0xffc06e, 5, 0.18);
            if(b.pierce<=0){ scene.remove(b.mesh); bullets.splice(j,1); }
            else b.pierce--;
            if(r.hp <= 0){
              score += r.tier*18;
              credits += r.tier;
              if(Math.random()<0.19) makePickup(r.mesh.position.clone(), Math.random()<0.5? "credit":"energy");
              addBoom(r.mesh.position, 0xff9d44, 24, 0.56);
              // fracture
              if(r.tier>1){
                for(let f=0;f<2;f++) spawnRock(r.mesh.position.z + 1.2, r.tier-1);
              }
              scene.remove(r.mesh); rocks.splice(i,1);
              break;
            }
          }
        }
        if(i>=rocks.length) continue;
        // collide ship
        if(invuln<=0 && r.mesh.position.distanceTo(ship.position) < r.r + 1.12){
          const dmg = r.tier*9;
          if(shield>0){ shield -= dmg; if(shield<0){ health+=shield; shield=0; } } else health -= dmg;
          invuln = 1.15;
          addBoom(r.mesh.position, 0xff5533, 34, 0.7);
          scene.remove(r.mesh); rocks.splice(i,1);
          continue;
        }
        if(r.mesh.position.z > 18){ scene.remove(r.mesh); rocks.splice(i,1); }
      }

      // foes
      for(let i=foes.length-1;i>=0;i--){
        const f = foes[i];
        f.t += dt;
        // movement patterns
        if(f.type==="dart"){
          f.vel.x += Math.sin(f.t*2.7 + f.sway)*dt*0.018;
          f.mesh.position.add(f.vel);
          f.mesh.rotation.z = f.vel.x * 2.7;
        } else if(f.type==="weaver"){
          f.mesh.position.x = Math.sin(f.t*1.9 + f.sway)*6.6 + f.sway*2.2;
          f.mesh.position.y = Math.cos(f.t*1.38)*3.2;
          f.mesh.position.z += 0.17 + Math.sin(f.t*1.7)*0.026;
        } else {
          f.mesh.position.add(f.vel);
        }
        f.mesh.rotation.y += dt*1.9;
        // shooting
        f.cd -= dt;
        let shootChance = f.type==="gunner"?0.95 : f.type==="slasher"?1.55 : 1.5;
        if(bossActive===f) shootChance = 0.34;
        if(f.cd <= 0 && f.mesh.position.z > -120 && f.mesh.position.z < 12){
          const count = f.type==="gunner"?3 : f.type==="boss1"?7 : f.type==="boss2"?5 : 1;
          for(let s=0;s<count;s++){
            const geo = new THREE.SphereGeometry(f.type.startsWith("boss")?0.34:0.19,8,8);
            const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: f.type==="weaver"?0x5effd7 : 0xff2d6d }));
            mesh.position.copy(f.mesh.position);
            scene.add(mesh);
            const dir = ship.position.clone().sub(f.mesh.position).normalize();
            if(count>1){
              const ang = (s/(count-1)-0.5)*0.42;
              dir.x += Math.sin(ang)*0.42;
              dir.y += Math.cos(ang)*0.11;
              dir.normalize();
            }
            eShots.push({ mesh, vel: dir.multiplyScalar(f.type.startsWith("boss")?0.56:0.42), life:3.5 });
          }
          f.cd = shootChance + Math.random()*0.95;
        }
        // bullet collisions
        let dead=false;
        for(let j=bullets.length-1;j>=0;j--){
          const b=bullets[j];
          if(f.mesh.position.distanceTo(b.mesh.position) < (f.type.startsWith("boss")?3.1:1.15)){
            f.hp -= b.dmg;
            addBoom(b.mesh.position, 0xff7ae2, 6, 0.22);
            if(b.pierce<=0){ scene.remove(b.mesh); bullets.splice(j,1); } else b.pierce--;
            if(f.hp <=0){ dead=true; break; }
          }
        }
        if(dead){
          const pts = f.type==="boss1"||f.type==="boss2"? 660 : f.type==="gunner"?54 : f.type==="slasher"?44 : f.type==="weaver"?38 : 28;
          score += pts * (1 + combo*0.13);
          credits += f.type.startsWith("boss")? 88 : 8 + Math.floor(Math.random()*5);
          kills++;
          combo++;
          comboTimer = 3.6;
          addBoom(f.mesh.position, f.type.startsWith("boss")? 0xffe066 : 0xff4fae, f.type.startsWith("boss")?140:36, f.type.startsWith("boss")?1.5:0.63);
          const drops = f.type.startsWith("boss")? 4 : Math.random()<0.44?1:0;
          for(let d=0;d<drops;d++){
            const kinds:(Pickup["kind"])[] = ["hp","shield","energy","credit","overdrive"];
            makePickup(f.mesh.position.clone().add(new THREE.Vector3((Math.random()-0.5)*1.6,(Math.random()-0.5)*1.1,0)), kinds[Math.floor(Math.random()*kinds.length)]);
          }
          blip(310,"triangle",0.11,0.15);
          if(bossActive===f) bossActive=null;
          scene.remove(f.mesh); foes.splice(i,1);
          continue;
        }
        // collide player
        if(invuln<=0 && f.mesh.position.distanceTo(ship.position) < (f.type.startsWith("boss")?3.8:1.52)){
          const dmg = f.type.startsWith("boss")? 34 : 20;
          if(shield>0){ shield -= dmg*1.4; if(shield<0){ health+=shield; shield=0; } } else health -= dmg;
          invuln=1.25;
          addBoom(f.mesh.position, 0xff3e7d, 40, 0.9);
          if(!f.type.startsWith("boss")){ scene.remove(f.mesh); foes.splice(i,1); }
          continue;
        }
        if(f.mesh.position.z > 17){
          scene.remove(f.mesh); foes.splice(i,1);
          if(bossActive===f) bossActive=null;
        }
      }

      // pickups
      for(let i=pickups.length-1;i>=0;i--){
        const p = pickups[i];
        p.bob += dt*3.2;
        p.mesh.position.z += dt*3.3;
        p.mesh.position.y += Math.sin(p.bob)*dt*0.18;
        p.mesh.rotation.y += dt*2.1;
        p.mesh.rotation.x += dt*1.35;
        p.life -= dt;
        // tractor
        const dist = p.mesh.position.distanceTo(ship.position);
        if(dist < 5.5) {
          const dir = ship.position.clone().sub(p.mesh.position).normalize().multiplyScalar(dt*18);
          p.mesh.position.add(dir);
        }
        if(dist < 1.45){
          if(p.kind==="hp"){ health = Math.min(maxHealth, health+28); }
          else if(p.kind==="shield"){ shield = Math.min(maxShield, shield+33); }
          else if(p.kind==="energy"){ energy = Math.min(100, energy+36); }
          else if(p.kind==="credit"){ credits += 12 + sector*2; creditBank = credits; localStorage.setItem("nebula_credits", credits.toString()); }
          else if(p.kind==="overdrive"){ overdrive = 6.2; }
          addBoom(p.mesh.position, 0xc6ffff, 18, 0.33);
          blip(1060,"sine",0.105,0.16);
          scene.remove(p.mesh); pickups.splice(i,1);
          continue;
        }
        if(p.life<=0 || p.mesh.position.z>16){ scene.remove(p.mesh); pickups.splice(i,1); }
      }

      // death check
      if(health <= 0){
        running = false;
        addBoom(ship.position, 0x8efdff, 82, 1.18);
        blip(90,"sawtooth",0.55,0.21);
        creditBank = credits;
        localStorage.setItem("nebula_credits", credits.toString());
        const hi = Math.max(score, parseInt(localStorage.getItem("nebula_hi")||"0",10));
        localStorage.setItem("nebula_hi", String(hi));
        onState({ phase:"gameover", score, credits, kills, sector, wave });
      }

      // trail update
      const lWorld = new THREE.Vector3(-0.62, -0.12, 0.95).applyMatrix4(ship.matrixWorld);
      const rWorld = new THREE.Vector3(0.62, -0.12, 0.95).applyMatrix4(ship.matrixWorld);
      trailLpos.pop(); trailLpos.unshift(lWorld.clone());
      trailRpos.pop(); trailRpos.unshift(rWorld.clone());
      const lp = trailLGeo.attributes.position as THREE.BufferAttribute;
      const rp = trailRGeo.attributes.position as THREE.BufferAttribute;
      for(let t=0;t<trailCount;t++){ lp.setXYZ(t, trailLpos[t].x, trailLpos[t].y, trailLpos[t].z); rp.setXYZ(t, trailRpos[t].x, trailRpos[t].y, trailRpos[t].z); }
      lp.needsUpdate = true; rp.needsUpdate = true;
    }

    // ship / camera idle
    if(!running){
      ship.rotation.y += dt*0.34;
      camera.position.x = Math.sin(clock.elapsedTime*0.16)*1.85;
      camera.position.y = 3.1 + Math.sin(clock.elapsedTime*0.38)*0.36;
      camera.position.z = 13.2;
      camera.lookAt(0,0,0);
    }

    // shield bubble pulse
    shieldMesh.material.opacity = shield > 6 ? 0.07 + Math.max(0, Math.sin(clock.elapsedTime*7)*0.043) : 0;
    ship.visible = running ? (invuln<=0 || Math.floor(invuln*22)%2===0) : true;

    // explosions
    for(let i=boom.length-1;i>=0;i--){
      const q=boom[i];
      q.mesh.position.addScaledVector(q.vel, dt);
      q.vel.multiplyScalar(1 - dt*0.98);
      q.life -= dt;
      const f = q.life / q.max;
      (q.mesh.material as THREE.MeshBasicMaterial).opacity = f;
      q.mesh.scale.setScalar(0.28 + (1-f)*1.14);
      q.mesh.rotation.x += q.rot.x*dt;
      q.mesh.rotation.y += q.rot.y*dt;
      if(q.life<=0){ scene.remove(q.mesh); boom.splice(i,1); }
    }

    // push UI updates ~6fps
    if (Math.floor(clock.elapsedTime*6) % 1 === 0){
      onState({
        hud: { score, credits, combo, kills, sector, wave, health: Math.max(0,Math.round(health)), maxHealth, shield: Math.max(0,Math.round(shield)), maxShield, energy:Math.round(energy), heat:Math.round(heat), weapon, dashCd: Math.max(0,dashCd), overdrive: Math.max(0,overdrive), boss: bossActive ? Math.max(0, bossActive.hp) : null }
      });
    }

    renderer.render(scene, camera);
  };
  update();

  const api: GameAPI = {
    dispose(){
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      window.removeEventListener("resize", onResize);
      renderer.domElement.removeEventListener("mousemove", mm);
      renderer.domElement.removeEventListener("mousedown", mdown);
      window.removeEventListener("mouseup", mup);
      renderer.dispose();
      if(mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
    },
    startRun,
    pause(p){ paused = p; },
    input: {
      keys, mouse,
      dash,
      weapon(n){ weapon=n; }
    },
    getStats(){ return { score, credits, combo, kills, sector, health, shield, energy }; },
    buyUpgrade(id){
      const costs:Record<string,number> = { hull:65, engines:72, shieldCap:60, weaponCore:84, drones:120 };
      const price = costs[id] ? costs[id] * (1 + (upgrades as any)[id]) : 9999;
      if(credits >= price && (upgrades as any)[id] < 6){
        credits -= price;
        creditBank = credits;
        localStorage.setItem("nebula_credits", credits.toString());
        (upgrades as any)[id]++;
        maxHealth = 120 + upgrades.hull*24;
        maxShield = 45 + upgrades.shieldCap*18;
        health = maxHealth; shield = maxShield;
        blip(660,"triangle",0.16,0.2);
        return true;
      }
      return false;
    },
    getUpgrades(){ return { ...upgrades }; }
  };

  return api;
}
