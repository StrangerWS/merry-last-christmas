import * as THREE from 'three';
import type { PS1Textures } from '../graphics/textures';
import {
  SNOW_WORLD_CENTER_Z,
  SNOW_WORLD_DEPTH,
  SNOW_WORLD_WIDTH,
  SnowTrackCanvas,
} from '../graphics/snowTracks';
import type { BearTrapProp, TripwireProp } from '../game/types';
import { LANE_FAR_X } from '../game/waves';
import { BASE_FENCE_SECTION_HP, YARD_Z_FENCE } from '../game/config';

export interface FenceSection {
  lane: number;
  xCenter: number;
  width: number;
  group: THREE.Group;
  intactMesh: THREE.Mesh;
  brokenMesh: THREE.Group;
  hp: number;
  maxHp: number;
  shake: number;
  broken: boolean;
}

export interface YardObjects {
  root: THREE.Group;
  ambientLight: THREE.HemisphereLight;
  dirLight: THREE.DirectionalLight;
  windowLight: THREE.PointLight;
  porchLanternLight: THREE.PointLight;
  floodlight: THREE.SpotLight;
  floodlightCone: THREE.Mesh;
  floodlightBulb: THREE.Mesh;
  fog: THREE.FogExp2;

  decorationsGroup: THREE.Group;
  garlandBulbs: THREE.Mesh[];
  heavyDriftsGroup: THREE.Group;
  steelFenceGroup: THREE.Group;
  shockMeshGroup: THREE.Group;
  baitGroup: THREE.Group;
  teslaArcLine: THREE.Line;

  turretBase: THREE.Group;
  turretHead: THREE.Group;
  turretBarrelMain: THREE.Mesh;
  turretBarrelSecond: THREE.Mesh;
  turretBarrelHeavy: THREE.Mesh;
  turretBarrelMat: THREE.MeshLambertMaterial;
  muzzleFlash: THREE.Mesh;
  laserLine: THREE.Line;

  aaTurretGroup: THREE.Group;
  aaHead: THREE.Group;
  aaFlash: THREE.Mesh;

  tripwires: TripwireProp[];
  bearTraps: BearTrapProp[];
  fenceSections: FenceSection[];

  snowParticles: THREE.Points;
  snowVelocities: Float32Array;
  snowMat: THREE.PointsMaterial;

  skyStars: THREE.Points;
  moonMesh: THREE.Mesh;
  sunDisc: THREE.Mesh;

  updateDecorLights: (time: number) => void;
  updateSnow: (dt: number, heavy: boolean) => void;
  updateFenceVisuals: (dt: number) => void;
  resetFence: (hpPerSection: number) => void;
  setTimeOfDay: (duskT: number, irT: number, hasFloodlight: boolean, hasIr: boolean) => void;
  setDayNight: (isNight: boolean, hasFloodlight: boolean, hasIr: boolean) => void;
}

export function buildYard(
  scene: THREE.Scene,
  textures: PS1Textures,
  tracks: SnowTrackCanvas
): YardObjects {
  const root = new THREE.Group();
  scene.add(root);

  const fog = new THREE.FogExp2(0xb8cade, 0.024);
  scene.fog = fog;
  scene.background = new THREE.Color(0x9cb4cf);

  // ---- Lighting ----
  const ambientLight = new THREE.HemisphereLight(0xcfe0f5, 0x5c6d82, 1.15);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xfff2dc, 1.3);
  dirLight.position.set(12, 22, -6);
  scene.add(dirLight);

  // ---- Sky elements (moon / dim winter sun / stars) ----
  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(2.8, 12),
    new THREE.MeshBasicMaterial({ color: 0xffe8c2, fog: false })
  );
  sunDisc.position.set(14, 16, -46);
  scene.add(sunDisc);

  const moonMesh = new THREE.Mesh(
    new THREE.CircleGeometry(2.1, 10),
    new THREE.MeshBasicMaterial({ color: 0xdceeff, fog: false })
  );
  moonMesh.position.set(-12, 15, -46);
  moonMesh.visible = false;
  scene.add(moonMesh);

  const starCount = 120;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPos[i * 3] = (Math.random() - 0.5) * 90;
    starPos[i * 3 + 1] = 8 + Math.random() * 24;
    starPos[i * 3 + 2] = -40 - Math.random() * 14;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const skyStars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xeaf4ff, size: 0.45, fog: false })
  );
  skyStars.visible = false;
  scene.add(skyStars);

  // ---- Snow Ground with dynamic footprints texture ----
  const groundGeo = new THREE.PlaneGeometry(SNOW_WORLD_WIDTH, SNOW_WORLD_DEPTH, 14, 18);
  groundGeo.rotateX(-Math.PI / 2);
  // Subtle organic undulation outside center path
  const gPos = groundGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i);
    const z = gPos.getZ(i) + SNOW_WORLD_CENTER_Z;
    const edgeFactor = Math.min(1, Math.max(0, (Math.abs(x) - 4) / 8));
    const bump = (Math.sin(x * 0.55) * Math.cos(z * 0.38) * 0.12) * edgeFactor;
    gPos.setY(i, Math.max(0, bump));
  }
  groundGeo.computeVertexNormals();

  const groundMat = new THREE.MeshLambertMaterial({
    map: tracks.texture,
    color: 0xffffff,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.position.set(0, 0, SNOW_WORLD_CENTER_Z);
  root.add(ground);

  // ---- LEFT: Single-story House Exterior Wall ----
  const houseGroup = new THREE.Group();
  const sidingMat = new THREE.MeshLambertMaterial({ map: textures.woodSiding, color: 0xddd2c6 });
  const stoneMat = new THREE.MeshLambertMaterial({ map: textures.stoneFoundation, color: 0xd0d4da });
  const timberMat = new THREE.MeshLambertMaterial({ map: textures.darkTimber, color: 0xc2aa92 });

  // Main wall facing yard (x = -4.2, z from +1.5 to -12.5)
  const houseWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.0, 14.0), sidingMat);
  houseWall.position.set(-4.3, 1.85, -5.5);
  houseGroup.add(houseWall);

  // Stone foundation along base
  const houseBase = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 14.1), stoneMat);
  houseBase.position.set(-4.26, 0.31, -5.5);
  houseGroup.add(houseBase);

  // Corner trim post
  const cornerTrim = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.35, 0.18), timberMat);
  cornerTrim.position.set(-4.04, 1.67, -12.42);
  houseGroup.add(cornerTrim);

  // Back wall corner wrapping left into yard
  const houseBack = new THREE.Mesh(new THREE.BoxGeometry(5.5, 3.0, 0.45), sidingMat);
  houseBack.position.set(-6.9, 1.85, -12.4);
  houseGroup.add(houseBack);

  const houseBackBase = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.62, 0.56), stoneMat);
  houseBackBase.position.set(-6.9, 0.31, -12.38);
  houseGroup.add(houseBackBase);

  // Glowing frosted window on left house wall
  const windowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.65, 1.25),
    new THREE.MeshBasicMaterial({ map: textures.frostedWindow })
  );
  windowMesh.rotation.y = Math.PI / 2;
  windowMesh.position.set(-4.06, 1.72, -5.4);
  houseGroup.add(windowMesh);

  // Window frame & snow-topped sill
  const sill = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 1.85), timberMat);
  sill.position.set(-3.98, 1.07, -5.4);
  houseGroup.add(sill);
  const sillSnow = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.08, 1.82),
    new THREE.MeshLambertMaterial({ color: 0xecf4fc })
  );
  sillSnow.position.set(-3.98, 1.15, -5.4);
  houseGroup.add(sillSnow);

  // Warm light leaking out window onto left snow
  const windowLight = new THREE.PointLight(0xffa74d, 1.0, 14, 0);
  windowLight.position.set(-3.4, 1.7, -5.4);
  houseGroup.add(windowLight);

  // Gutter downspout
  const downspout = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 3.3, 0.14),
    new THREE.MeshLambertMaterial({ map: textures.metal, color: 0x6f777f })
  );
  downspout.position.set(-4.0, 1.65, -11.95);
  houseGroup.add(downspout);

  // Second small frosted window further down wall
  const win2 = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 0.95),
    new THREE.MeshBasicMaterial({ map: textures.frostedWindow })
  );
  win2.rotation.y = Math.PI / 2;
  win2.position.set(-4.06, 1.78, -9.2);
  houseGroup.add(win2);

  root.add(houseGroup);

  // ---- RIGHT: Carport / Wooden Awning (навес) ----
  const awningGroup = new THREE.Group();
  const roofMat = new THREE.MeshLambertMaterial({ map: textures.corrugatedRoof, color: 0xc8d4df });
  const snowCapMat = new THREE.MeshLambertMaterial({ color: 0xe6f0fa });

  // Vertical support posts on the right side
  const postZs = [-1.4, -5.4, -9.2];
  for (const pz of postZs) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.75, 0.22), timberMat);
    post.position.set(3.55, 1.37, pz);
    awningGroup.add(post);

    // Outer post further right for depth
    const outerPost = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.25, 0.22), timberMat);
    outerPost.position.set(8.2, 1.12, pz);
    awningGroup.add(outerPost);

    // Angled knee brace
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.8, 0.12), timberMat);
    brace.position.set(3.85, 2.38, pz);
    brace.rotation.z = Math.PI / 4;
    awningGroup.add(brace);
  }

  // Horizontal side beam connecting inner posts
  const sideBeam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 10.6), timberMat);
  sideBeam.position.set(3.55, 2.68, -4.5);
  awningGroup.add(sideBeam);

  // Slanted corrugated awning roof panel
  const awningRoof = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.14, 11.2), roofMat);
  awningRoof.position.set(5.95, 2.68, -4.6);
  awningRoof.rotation.z = -0.14;
  awningGroup.add(awningRoof);

  // Snow blanket on awning roof edge
  const awningSnow = new THREE.Mesh(new THREE.BoxGeometry(5.65, 0.14, 11.25), snowCapMat);
  awningSnow.position.set(5.95, 2.8, -4.6);
  awningSnow.rotation.z = -0.14;
  awningGroup.add(awningSnow);

  // Hanging icicles along awning inner beam
  const icicleMat = new THREE.MeshBasicMaterial({
    color: 0xdff2ff,
    transparent: true,
    opacity: 0.82,
  });
  for (let i = 0; i < 12; i++) {
    const len = 0.2 + ((i * 37) % 10) * 0.035;
    const ic = new THREE.Mesh(new THREE.ConeGeometry(0.045, len, 4), icicleMat);
    ic.rotation.x = Math.PI;
    ic.position.set(3.48, 2.55 - len * 0.5, -0.8 - i * 0.78);
    awningGroup.add(ic);
  }

  // Firewood stack tucked under the awning
  const logMat = new THREE.MeshLambertMaterial({ map: textures.bark });
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 5; col++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.9, 6), logMat);
      log.rotation.z = Math.PI / 2;
      log.position.set(4.9 + (row % 2) * 0.06, 0.12 + row * 0.2, -3.5 - col * 0.24);
      awningGroup.add(log);
    }
  }

  // Warm lantern hanging from front-inner awning post
  const lanternBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.28, 0.2),
    new THREE.MeshBasicMaterial({ color: 0xffd27a })
  );
  lanternBody.position.set(3.38, 2.15, -5.4);
  awningGroup.add(lanternBody);
  const porchLanternLight = new THREE.PointLight(0xffb85c, 0.9, 14, 0);
  porchLanternLight.position.set(3.2, 2.05, -5.4);
  awningGroup.add(porchLanternLight);

  root.add(awningGroup);

  // ---- TOP: House Roof Overhang / Soffit right above camera (y = 2.5m) ----
  const overhangGroup = new THREE.Group();
  const soffitMat = new THREE.MeshLambertMaterial({ map: textures.soffitWood, color: 0xb9aa9c });
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.22, 0.18), new THREE.MeshLambertMaterial({ map: textures.darkTimber, color: 0xa08874 }));
  fascia.position.set(0, 3.28, -2.25);
  overhangGroup.add(fascia);

  const soffit = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.14, 3.2), soffitMat);
  soffit.position.set(0, 3.38, -0.75);
  overhangGroup.add(soffit);

  // Subtle bounce light under eaves so wood siding, soffit & turret read cleanly
  const eaveFill = new THREE.PointLight(0xc8daec, 0.65, 14, 0);
  eaveFill.position.set(0.2, 2.7, -1.6);
  overhangGroup.add(eaveFill);

  // Roof lip snow peeking at edge
  const topSnow = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.1, 0.28), snowCapMat);
  topSnow.position.set(0, 3.44, -2.25);
  overhangGroup.add(topSnow);

  // Crisp icicles hanging across the top border of the CCTV frame
  for (let i = 0; i < 19; i++) {
    const x = -4.2 + i * 0.46 + ((i * 19) % 7) * 0.025;
    const len = 0.18 + ((i * 53) % 10) * 0.028;
    const ic = new THREE.Mesh(new THREE.ConeGeometry(0.036, len, 4), icicleMat);
    ic.rotation.x = Math.PI;
    ic.position.set(x, 3.16 - len * 0.5, -2.26);
    overhangGroup.add(ic);
  }

  root.add(overhangGroup);

  // ---- Back Yard Fence (5 breakable lane panels + solid side wings), Shed, Pine Treeline ----
  const fenceMat = new THREE.MeshLambertMaterial({ map: textures.fenceWood, color: 0xd0c2b2 });
  const brokenWoodMat = new THREE.MeshLambertMaterial({ map: textures.darkTimber, color: 0x9b7e66 });

  // Solid outer wings closing left and right sides of the yard perimeter
  const wingL = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.55, 0.2), fenceMat);
  wingL.position.set(-8.2, 0.77, YARD_Z_FENCE);
  root.add(wingL);

  const wingR = new THREE.Mesh(new THREE.BoxGeometry(4.7, 1.55, 0.2), fenceMat);
  wingR.position.set(8.1, 0.77, YARD_Z_FENCE);
  root.add(wingR);

  // 5 individual breakable fence sections aligned with the 5 approach lanes!
  const fenceSections: FenceSection[] = [];
  for (let i = 0; i < LANE_FAR_X.length; i++) {
    const cx = LANE_FAR_X[i];
    const width = i === 4 ? 2.15 : 2.35;
    const g = new THREE.Group();
    g.position.set(cx, 0, YARD_Z_FENCE);

    // Side posts that remain standing when broken
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.65, 0.18), brokenWoodMat);
    postL.position.set(-width * 0.5, 0.82, 0);
    const postR = postL.clone();
    postR.position.x = width * 0.5;
    g.add(postL, postR);

    const intactMesh = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.08, 1.52, 0.16),
      new THREE.MeshLambertMaterial({ map: textures.fenceWood, color: 0xd4c6b4 })
    );
    intactMesh.position.y = 0.76;
    g.add(intactMesh);

    const brokenMesh = new THREE.Group();
    brokenMesh.visible = false;
    // Jagged splintered stubs + fallen plank debris in the snow
    for (let s = -1; s <= 1; s++) {
      const stub = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.34 + Math.abs(s) * 0.14, 0.12),
        brokenWoodMat
      );
      stub.position.set(s * 0.62, 0.18, 0);
      stub.rotation.z = s * 0.18;
      brokenMesh.add(stub);

      const plank = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, 0.09, 0.22),
        brokenWoodMat
      );
      plank.position.set(s * 0.45, 0.06, 0.75 + Math.abs(s) * 0.35);
      plank.rotation.y = s * 0.55 + 0.2;
      brokenMesh.add(plank);
    }
    g.add(brokenMesh);

    root.add(g);
    fenceSections.push({
      lane: i,
      xCenter: cx,
      width,
      group: g,
      intactMesh,
      brokenMesh,
      hp: BASE_FENCE_SECTION_HP,
      maxHp: BASE_FENCE_SECTION_HP,
      shake: 0,
      broken: false,
    });
  }

  const leftFence = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.55, 16), fenceMat);
  leftFence.position.set(-10.4, 0.77, -20.0);
  root.add(leftFence);

  const rightFence = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.55, 22), fenceMat);
  rightFence.position.set(10.4, 0.77, -17.0);
  root.add(rightFence);

  // Small backyard tool shed (mid-back right)
  const shed = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 2.3, 2.6),
    new THREE.MeshLambertMaterial({ map: textures.woodSiding, color: 0xbcb0a4 })
  );
  shed.position.set(7.4, 1.15, -21.5);
  root.add(shed);
  const shedRoof = new THREE.Mesh(
    new THREE.ConeGeometry(2.6, 1.15, 4),
    new THREE.MeshLambertMaterial({ color: 0xdfe9f3 })
  );
  shedRoof.rotation.y = Math.PI / 4;
  shedRoof.position.set(7.4, 2.85, -21.5);
  root.add(shedRoof);

  // Background pine forest silhouette beyond fence
  const pineMat = new THREE.MeshLambertMaterial({ map: textures.pineNeedles });
  const treePositions = [
    [-12, -31, 6.2], [-9.2, -33, 7.5], [-6.5, -30.5, 5.8], [-3.2, -33.5, 8.2],
    [0.2, -32.2, 6.8], [3.6, -33.8, 7.8], [6.4, -30.8, 6.0], [9.5, -32.5, 7.4],
    [12.5, -30.2, 6.5], [-11.5, -24, 5.8], [11.8, -24.5, 6.4],
  ];
  for (const [tx, tz, th] of treePositions) {
    const tGroup = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, th * 0.25, 5), logMat);
    trunk.position.y = th * 0.12;
    tGroup.add(trunk);
    for (let tier = 0; tier < 3; tier++) {
      const r = (2.1 - tier * 0.5) * (th / 6.5);
      const ch = th * 0.38;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, ch, 6), pineMat);
      cone.position.y = th * (0.34 + tier * 0.22);
      tGroup.add(cone);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.72, ch * 0.32, 6), snowCapMat);
      cap.position.y = th * (0.44 + tier * 0.22);
      tGroup.add(cap);
    }
    tGroup.position.set(tx, 0, tz);
    root.add(tGroup);
  }

  // Regular low snowdrifts along edges
  const driftCoords = [
    [-3.6, -3.2, 1.4, 0.42, 2.2], [-3.4, -8.8, 1.3, 0.45, 2.5],
    [3.8, -11.5, 1.6, 0.48, 2.1], [-7.5, -25.8, 2.8, 0.75, 1.9],
    [5.2, -25.5, 2.6, 0.7, 1.8], [0.2, -26.2, 2.4, 0.55, 1.6],
  ];
  for (const [dx, dz, rx, ry, rz] of driftCoords) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(1, 7, 5), snowCapMat);
    d.scale.set(rx, ry, rz);
    d.position.set(dx, ry * 0.25, dz);
    root.add(d);
  }

  // Heavy Snowfall upgrade extra snowdrifts
  const heavyDriftsGroup = new THREE.Group();
  heavyDriftsGroup.visible = false;
  const extraDrifts = [
    [-2.5, -13.5, 2.2, 0.62, 1.8], [2.4, -15.5, 2.4, 0.66, 1.7],
    [-4.8, -18.2, 2.6, 0.78, 2.0], [4.5, -19.0, 2.5, 0.74, 2.1],
    [0.1, -10.5, 1.8, 0.36, 1.2], [-1.2, -21.5, 2.8, 0.7, 1.8],
  ];
  for (const [dx, dz, rx, ry, rz] of extraDrifts) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(1, 7, 5), snowCapMat);
    d.scale.set(rx, ry, rz);
    d.position.set(dx, ry * 0.3, dz);
    heavyDriftsGroup.add(d);
  }
  root.add(heavyDriftsGroup);

  // ---- Day 5+ Christmas Decorations ----
  const decorationsGroup = new THREE.Group();
  decorationsGroup.visible = false;
  const garlandBulbs: THREE.Mesh[] = [];
  const bulbColors = [0xff2a2a, 0x2cff5e, 0xffd633, 0x33a6ff, 0xff66cc];

  const addGarlandSpan = (
    a: THREE.Vector3,
    b: THREE.Vector3,
    count: number,
    sag = 0.22,
    bulbSize = 0.09
  ) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const p = new THREE.Vector3().lerpVectors(a, b, t);
      p.y -= Math.sin(t * Math.PI) * sag;
      pts.push(p);
      if (i > 0 && i < count) {
        const col = bulbColors[garlandBulbs.length % bulbColors.length];
        const bulb = new THREE.Mesh(
          new THREE.BoxGeometry(bulbSize, bulbSize, bulbSize),
          new THREE.MeshBasicMaterial({ color: col })
        );
        bulb.position.copy(p);
        decorationsGroup.add(bulb);
        garlandBulbs.push(bulb);
      }
    }
    const wire = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: 0x1e2c1e })
    );
    decorationsGroup.add(wire);
  };

  // String lights along top overhang, awning beam, house wall & back fence
  addGarlandSpan(new THREE.Vector3(-4.2, 3.16, -2.3), new THREE.Vector3(3.6, 3.16, -2.3), 18, 0.12, 0.068);
  addGarlandSpan(new THREE.Vector3(3.45, 2.6, -1.4), new THREE.Vector3(3.45, 2.6, -9.2), 14, 0.22, 0.095);
  addGarlandSpan(new THREE.Vector3(-4.02, 2.62, -2.0), new THREE.Vector3(-4.02, 2.62, -12.0), 16, 0.24, 0.095);
  addGarlandSpan(new THREE.Vector3(-9.5, 1.58, -27.3), new THREE.Vector3(9.5, 1.58, -27.3), 24, 0.3, 0.14);

  // Holiday wreath on house wall
  const wreath = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.14, 6, 10),
    new THREE.MeshLambertMaterial({ map: textures.pineNeedles, color: 0x2c6e37 })
  );
  wreath.rotation.y = Math.PI / 2;
  wreath.position.set(-4.02, 1.85, -3.15);
  decorationsGroup.add(wreath);
  const bow = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.22, 0.28),
    new THREE.MeshBasicMaterial({ color: 0xe62020 })
  );
  bow.position.set(-3.98, 2.26, -3.15);
  decorationsGroup.add(bow);

  // Giant candy canes flanking the yard path
  const caneMat = new THREE.MeshLambertMaterial({ map: textures.candyCane });
  for (const [cx, cz] of [[-3.1, -6.5], [2.9, -6.8], [-5.2, -15.5], [5.4, -15.5]]) {
    const cane = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.65, 6), caneMat);
    cane.position.set(cx, 0.82, cz);
    decorationsGroup.add(cane);
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.1, 6, 8, Math.PI), caneMat);
    hook.position.set(cx + (cx < 0 ? 0.22 : -0.22), 1.65, cz);
    decorationsGroup.add(hook);
  }

  // Wrapped gift boxes under window & awning
  const giftDefs: [number, number, number, THREE.CanvasTexture][] = [
    [-3.3, -4.5, 0.56, textures.giftRed],
    [-3.5, -5.2, 0.44, textures.giftBlue],
    [-3.2, -5.65, 0.38, textures.giftGold],
    [3.05, -5.0, 0.52, textures.giftGold],
    [3.25, -5.75, 0.46, textures.giftRed],
  ];
  for (const [gx, gz, gs, tex] of giftDefs) {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(gs, gs * 0.85, gs),
      new THREE.MeshLambertMaterial({ map: tex })
    );
    box.position.set(gx, gs * 0.425, gz);
    box.rotation.y = (gx + gz) * 0.7;
    decorationsGroup.add(box);
  }

  root.add(decorationsGroup);

  // ---- Upgrade Props: Steel Fence, Shock Mesh, Bait, Tesla Arc ----
  const steelFenceGroup = new THREE.Group();
  steelFenceGroup.visible = false;
  const steelMat = new THREE.MeshLambertMaterial({ map: textures.metal, color: 0x69747e });
  for (let x = -7.2; x <= 7.2; x += 1.2) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.35, 0.1), steelMat);
    bar.position.set(x, 0.67, -14.2);
    steelFenceGroup.add(bar);
  }
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(15.0, 0.1, 0.12), steelMat);
  topRail.position.set(0, 1.25, -14.2);
  steelFenceGroup.add(topRail);
  root.add(steelFenceGroup);

  const shockMeshGroup = new THREE.Group();
  shockMeshGroup.visible = false;
  const shockWire = new THREE.Mesh(
    new THREE.BoxGeometry(8.8, 0.06, 0.06),
    new THREE.MeshBasicMaterial({ color: 0x45d7ff })
  );
  shockWire.position.set(0, 0.55, -3.5);
  shockMeshGroup.add(shockWire);
  const shockWire2 = shockWire.clone();
  shockWire2.position.y = 0.25;
  shockMeshGroup.add(shockWire2);
  root.add(shockMeshGroup);

  const baitGroup = new THREE.Group();
  baitGroup.visible = false;
  const baitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.28, 0.5),
    new THREE.MeshLambertMaterial({ color: 0x8f2424 })
  );
  baitMesh.position.set(-0.4, 0.14, -12.5);
  baitGroup.add(baitMesh);
  const bone = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.9, 5),
    new THREE.MeshLambertMaterial({ color: 0xe8e2d0 })
  );
  bone.rotation.z = Math.PI / 2;
  bone.position.set(-0.4, 0.18, -12.5);
  baitGroup.add(bone);
  root.add(baitGroup);

  const teslaArcLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 2.8, -1.7),
      new THREE.Vector3(0, 2.0, -5),
      new THREE.Vector3(0, 1.0, -8),
    ]),
    new THREE.LineBasicMaterial({ color: 0x88f2ff })
  );
  teslaArcLine.visible = false;
  root.add(teslaArcLine);

  // ---- Floodlight upgrade (decay = 0 for crisp yard reach in Three r172) ----
  const floodlight = new THREE.SpotLight(0xfff4d4, 0, 38, 0.62, 0.5, 0);
  floodlight.position.set(0, 2.9, -1.5);
  floodlight.target.position.set(0, 0, -17);
  root.add(floodlight);
  root.add(floodlight.target);

  const floodlightBulb = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.18, 0.2),
    new THREE.MeshBasicMaterial({ color: 0xfff3c4 })
  );
  floodlightBulb.position.set(0, 2.92, -1.75);
  floodlightBulb.visible = false;
  root.add(floodlightBulb);

  const floodlightCone = new THREE.Mesh(
    new THREE.ConeGeometry(8.5, 22, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfff4c2,
      transparent: true,
      opacity: 0.06,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  floodlightCone.position.set(0, 1.4, -12.5);
  floodlightCone.rotation.x = -Math.PI * 0.44;
  floodlightCone.visible = false;
  root.add(floodlightCone);

  // ---- Mounted Turret under bottom-edge of camera (local +Z points toward target!) ----
  const turretBase = new THREE.Group();
  turretBase.position.set(0.52, 1.82, -1.18);
  const turretMat = new THREE.MeshLambertMaterial({
    map: textures.metal,
    color: 0x9aa6b2,
    emissive: 0x1c232b,
    flatShading: true,
  });
  const turretBarrelMat = new THREE.MeshLambertMaterial({
    map: textures.metal,
    color: 0x8c9aa6,
    emissive: 0x101418,
    flatShading: true,
  });

  const mountPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.42), turretMat);
  mountPlate.position.y = -0.1;
  turretBase.add(mountPlate);

  const turretHead = new THREE.Group();
  turretBase.add(turretHead);

  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.62), turretMat);
  receiver.position.set(0, 0.04, 0.12);
  turretHead.add(receiver);

  const turretBarrelMain = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.048, 0.92, 6),
    turretBarrelMat
  );
  turretBarrelMain.rotation.x = Math.PI / 2;
  turretBarrelMain.position.set(0, 0.05, 0.72);
  turretHead.add(turretBarrelMain);

  const turretBarrelSecond = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.046, 0.88, 6),
    turretBarrelMat
  );
  turretBarrelSecond.rotation.x = Math.PI / 2;
  turretBarrelSecond.position.set(0.11, 0.05, 0.70);
  turretBarrelSecond.visible = false;
  turretHead.add(turretBarrelSecond);

  const turretBarrelHeavy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.062, 0.072, 1.18, 6),
    turretMat
  );
  turretBarrelHeavy.rotation.x = Math.PI / 2;
  turretBarrelHeavy.position.set(-0.14, 0.11, 0.76);
  turretBarrelHeavy.visible = false;
  turretHead.add(turretBarrelHeavy);

  const muzzleFlash = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.22, 0),
    new THREE.MeshBasicMaterial({ color: 0xffe066 })
  );
  muzzleFlash.position.set(0, 0.05, 1.24);
  muzzleFlash.visible = false;
  turretHead.add(muzzleFlash);

  root.add(turretBase);

  const laserLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0.52, 1.87, -2.4),
      new THREE.Vector3(0, 1.0, -15),
    ]),
    new THREE.LineBasicMaterial({ color: 0xff2828, transparent: true, opacity: 0.72 })
  );
  laserLine.visible = false;
  root.add(laserLine);

  // ---- AA Flak Turret (ПВО upgrade, local +Z points toward target!) ----
  const aaTurretGroup = new THREE.Group();
  aaTurretGroup.position.set(3.4, 0, -12.6);
  aaTurretGroup.visible = false;

  const aaPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 0.9, 6), steelMat);
  aaPedestal.position.y = 0.45;
  aaTurretGroup.add(aaPedestal);

  const aaHead = new THREE.Group();
  aaHead.position.y = 1.05;
  const aaBody = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.45, 0.75), steelMat);
  aaHead.add(aaBody);
  for (const bx of [-0.18, 0.18]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 1.2, 6), turretBarrelMat);
    b.rotation.x = Math.PI * 0.25;
    b.position.set(bx, 0.45, 0.45);
    aaHead.add(b);
  }
  const aaFlash = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.26, 0),
    new THREE.MeshBasicMaterial({ color: 0xffe066 })
  );
  aaFlash.position.set(0, 0.92, 0.92);
  aaFlash.visible = false;
  aaHead.add(aaFlash);
  aaTurretGroup.add(aaHead);
  root.add(aaTurretGroup);

  // ---- 3 Tripwires across porch perimeter ----
  const tripwires: TripwireProp[] = [];
  const twCoords: [number, number, number][] = [
    [-3.1, -0.8, -4.3],
    [-1.1, 1.3, -5.0],
    [1.1, 3.3, -4.3],
  ];
  for (const [xMin, xMax, z] of twCoords) {
    const g = new THREE.Group();
    g.visible = false;
    const sMat = new THREE.MeshLambertMaterial({ color: 0x3b4a36 });
    const stakeL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.55, 5), sMat);
    stakeL.position.set(xMin, 0.27, z);
    const stakeR = stakeL.clone();
    stakeR.position.set(xMax, 0.27, z);
    const wire = new THREE.Mesh(
      new THREE.BoxGeometry(xMax - xMin, 0.04, 0.04),
      new THREE.MeshBasicMaterial({ color: 0xff4242 })
    );
    wire.position.set((xMin + xMax) * 0.5, 0.36, z);
    g.add(stakeL, stakeR, wire);
    root.add(g);
    tripwires.push({ active: false, z, xMin, xMax, mesh: g });
  }

  // ---- 4 Bear Traps ----
  const bearTraps: BearTrapProp[] = [];
  const btCoords: [number, number][] = [
    [-2.4, -7.8], [2.2, -8.2], [-0.8, -10.8], [1.4, -12.8],
  ];
  for (const [x, z] of btCoords) {
    const g = new THREE.Group();
    g.visible = false;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.06, 5, 8),
      new THREE.MeshLambertMaterial({ color: 0x3a3e42 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, 0.05, z);
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.06, 6),
      new THREE.MeshLambertMaterial({ color: 0x6b2020 })
    );
    plate.position.set(x, 0.06, z);
    g.add(ring, plate);
    root.add(g);
    bearTraps.push({ active: false, x, z, mesh: g });
  }

  // ---- IR camera illuminator (decay = 0 so yard enemies never fall into pitch black!) ----
  const irLight = new THREE.SpotLight(0xbcecd0, 0, 46, 0.95, 0.6, 0);
  irLight.position.set(0, 2.5, 0.4);
  irLight.target.position.set(0, 1.0, -18);
  root.add(irLight);
  root.add(irLight.target);

  // Camera-aligned front fill directional light so the FRONT of every approaching mob is lit at night
  const nightCameraLight = new THREE.DirectionalLight(0xc2ecd6, 0);
  nightCameraLight.position.set(0, 3.2, 4.0);
  nightCameraLight.target.position.set(0, 1.0, -16);
  root.add(nightCameraLight);
  root.add(nightCameraLight.target);

  // ---- Falling Snow Particles (kept clear of lens) ----
  const snowCount = 500;
  const snowPos = new Float32Array(snowCount * 3);
  const snowVelocities = new Float32Array(snowCount * 3);
  for (let i = 0; i < snowCount; i++) {
    snowPos[i * 3] = (Math.random() - 0.5) * 24;
    snowPos[i * 3 + 1] = Math.random() * 9.5;
    snowPos[i * 3 + 2] = -4.5 - Math.random() * 25;
    snowVelocities[i * 3] = (Math.random() - 0.5) * 0.8;
    snowVelocities[i * 3 + 1] = 1.1 + Math.random() * 1.4;
    snowVelocities[i * 3 + 2] = (Math.random() - 0.5) * 0.4;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowMat = new THREE.PointsMaterial({
    color: 0xf4f9ff,
    size: 0.095,
    transparent: true,
    opacity: 0.78,
  });
  const snowParticles = new THREE.Points(snowGeo, snowMat);
  root.add(snowParticles);

  const updateDecorLights = (time: number) => {
    if (!decorationsGroup.visible) return;
    for (let i = 0; i < garlandBulbs.length; i++) {
      const b = garlandBulbs[i];
      const mat = b.material as THREE.MeshBasicMaterial;
      const pulse = 0.5 + 0.5 * Math.sin(time * 3.8 + i * 0.9);
      mat.color.setHex(bulbColors[i % bulbColors.length]).multiplyScalar(0.5 + pulse * 0.8);
    }
  };

  const updateSnow = (dt: number, heavy: boolean) => {
    const arr = (snowParticles.geometry.attributes.position as THREE.BufferAttribute).array as Float32Array;
    const speedMult = heavy ? 2.4 : 1.0;
    const wind = heavy ? 1.7 : 0.4;
    snowMat.size = heavy ? 0.14 : 0.095;
    snowMat.opacity = heavy ? 0.92 : 0.76;
    for (let i = 0; i < snowCount; i++) {
      const idx = i * 3;
      arr[idx] += (snowVelocities[idx] + wind) * dt;
      arr[idx + 1] -= snowVelocities[idx + 1] * speedMult * dt;
      arr[idx + 2] += snowVelocities[idx + 2] * dt;
      if (arr[idx + 1] < 0) {
        arr[idx + 1] = 8.8 + Math.random() * 1.5;
        arr[idx] = (Math.random() - 0.5) * 24;
        arr[idx + 2] = -4.5 - Math.random() * 25;
      }
      if (arr[idx] > 12) arr[idx] = -12;
      if (arr[idx] < -12) arr[idx] = 12;
    }
    snowParticles.geometry.attributes.position.needsUpdate = true;
  };

  const dayBg = new THREE.Color(0x9fb8d4);
  const duskBg = new THREE.Color(0x364863);
  const nightBg = new THREE.Color(0x0d1c28);
  const dayFog = new THREE.Color(0xb8cce0);
  const duskFog = new THREE.Color(0x3d4f6a);
  const nightFog = new THREE.Color(0x132630);
  const dayAmbSky = new THREE.Color(0xdceafa);
  const nightAmbSky = new THREE.Color(0x88c8b0);
  const dayAmbGnd = new THREE.Color(0x6e8298);
  const nightAmbGnd = new THREE.Color(0x2f4844);
  const dayDirCol = new THREE.Color(0xfff3de);
  const nightDirCol = new THREE.Color(0xb4e0cc);
  const tmpBg = new THREE.Color();

  const updateFenceVisuals = (dt: number) => {
    for (const s of fenceSections) {
      if (s.broken) {
        s.intactMesh.visible = false;
        s.brokenMesh.visible = true;
        continue;
      }
      s.intactMesh.visible = true;
      s.brokenMesh.visible = false;
      const dmgRatio = 1 - Math.max(0, s.hp / Math.max(1, s.maxHp));
      s.shake = Math.max(0, s.shake - dt * 5.0);
      const jitter = s.shake > 0 ? Math.sin(performance.now() * 0.06) * s.shake * 0.14 : 0;
      s.intactMesh.rotation.x = dmgRatio * 0.24 + jitter;
      s.intactMesh.rotation.z = dmgRatio * (s.lane % 2 === 0 ? 0.06 : -0.06);
      const mat = s.intactMesh.material as THREE.MeshLambertMaterial;
      mat.emissive.setRGB(s.shake * 0.35, s.shake * 0.16, 0);
    }
  };

  const resetFence = (hpPerSection: number) => {
    for (const s of fenceSections) {
      s.maxHp = hpPerSection;
      s.hp = hpPerSection;
      s.broken = false;
      s.shake = 0;
      s.intactMesh.visible = true;
      s.intactMesh.rotation.set(0, 0, 0);
      s.brokenMesh.visible = false;
      (s.intactMesh.material as THREE.MeshLambertMaterial).emissive.setRGB(0, 0, 0);
    }
  };

  const setTimeOfDay = (duskT: number, irT: number, hasFloodlight: boolean, hasIr: boolean) => {
    const d = Math.max(0, Math.min(1, duskT));
    const ir = Math.max(0, Math.min(1, irT));

    // Smooth day -> dusk -> deep night sky & fog
    if (d < 0.55) {
      const k = d / 0.55;
      tmpBg.copy(dayBg).lerp(duskBg, k);
      fog.color.copy(dayFog).lerp(duskFog, k);
    } else {
      const k = (d - 0.55) / 0.45;
      tmpBg.copy(duskBg).lerp(nightBg, k);
      fog.color.copy(duskFog).lerp(nightFog, k);
    }
    scene.background = tmpBg;
    fog.density = THREE.MathUtils.lerp(0.018, hasFloodlight ? 0.013 : hasIr ? 0.015 : 0.016, Math.max(d, ir));

    // Ambient dips gently through dusk then rises crisply with IR illumination
    const baseAmb = THREE.MathUtils.lerp(1.42, 0.36, d);
    const targetIrAmb = hasIr ? 1.48 : hasFloodlight ? 1.38 : 1.28;
    ambientLight.intensity = THREE.MathUtils.lerp(baseAmb, targetIrAmb, ir);
    ambientLight.color.copy(dayAmbSky).lerp(hasIr ? new THREE.Color(0x9be2c0) : nightAmbSky, Math.max(d * 0.4, ir));
    ambientLight.groundColor.copy(dayAmbGnd).lerp(nightAmbGnd, Math.max(d * 0.5, ir));

    const baseDir = THREE.MathUtils.lerp(1.5, 0.32, d);
    dirLight.intensity = THREE.MathUtils.lerp(baseDir, hasIr ? 1.25 : 1.02, ir);
    dirLight.color.copy(dayDirCol).lerp(nightDirCol, Math.max(d * 0.5, ir));

    // Camera IR flood lights fade in once IR-cut filter clicks
    irLight.intensity = ir * (hasIr ? 2.8 : 2.25);
    nightCameraLight.intensity = ir * (hasIr ? 1.55 : 1.22);

    // Warm house lights glow up organically as evening falls
    windowLight.intensity = THREE.MathUtils.lerp(0.9, 1.35, d);
    porchLanternLight.intensity = THREE.MathUtils.lerp(0.75, 1.2, d);

    sunDisc.visible = d < 0.45;
    moonMesh.visible = d > 0.5;
    skyStars.visible = d > 0.55;

    floodlight.intensity = hasFloodlight ? ir * 1.65 : 0;
    floodlightBulb.visible = hasFloodlight && ir > 0.2;
    floodlightCone.visible = hasFloodlight && ir > 0.2;
  };

  const setDayNight = (isNight: boolean, hasFloodlight: boolean, hasIr: boolean) => {
    setTimeOfDay(isNight ? 1 : 0, isNight ? 1 : 0, hasFloodlight, hasIr);
  };

  return {
    root,
    ambientLight,
    dirLight,
    windowLight,
    porchLanternLight,
    floodlight,
    floodlightCone,
    floodlightBulb,
    fog,
    decorationsGroup,
    garlandBulbs,
    heavyDriftsGroup,
    steelFenceGroup,
    shockMeshGroup,
    baitGroup,
    teslaArcLine,
    turretBase,
    turretHead,
    turretBarrelMain,
    turretBarrelSecond,
    turretBarrelHeavy,
    turretBarrelMat,
    muzzleFlash,
    laserLine,
    aaTurretGroup,
    aaHead,
    aaFlash,
    tripwires,
    bearTraps,
    fenceSections,
    snowParticles,
    snowVelocities,
    snowMat,
    skyStars,
    moonMesh,
    sunDisc,
    updateDecorLights,
    updateSnow,
    updateFenceVisuals,
    resetFence,
    setTimeOfDay,
    setDayNight,
  };
}
