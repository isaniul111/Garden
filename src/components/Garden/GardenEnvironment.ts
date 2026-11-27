import * as THREE from 'three';
import { applyAnimeCelShading } from './AnimeMaterials';
import { MOON_DIR, SUN_DIR } from './GardenLighting';
import { groundHeightAt, pathCenterXAt } from './gardenMath';
import { GardenTextureSet } from './textures';
import { buildCountrysideTrees } from './Trees';

export interface GardenEnvironmentHandle {
  group: THREE.Group;
  update: (elapsed: number, nightFactor: number) => void;
  dispose: () => void;
}

const _currSunDir = new THREE.Vector3();
const _currMoonDir = new THREE.Vector3();

export function buildGardenEnvironment(
  textures: GardenTextureSet,
  isSoftwareGl: boolean,
): GardenEnvironmentHandle {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // 1. Dynamic Day/Night Sky Dome (Golden-Hour Sunset <-> Starry Moonlit Night)
  const skyTimeUniform = { value: 0 };
  const skyNightUniform = { value: 0 };
  const skySunDirUniform = { value: SUN_DIR.clone() };
  const skyMoonDirUniform = { value: MOON_DIR.clone() };

  const skyGeo = track(new THREE.SphereGeometry(125, 36, 26));
  const skyMat = track(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: skyTimeUniform,
        uNightFactor: skyNightUniform,
        uSunDir: skySunDirUniform,
        uMoonDir: skyMoonDirUniform,
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying vec3 vWorldDir;
        uniform float uTime;
        uniform float uNightFactor;
        uniform vec3 uSunDir;
        uniform vec3 uMoonDir;

        float hash13(vec3 p3) {
          p3 = fract(p3 * 0.1031);
          p3 += dot(p3, p3.zyx + 31.32);
          return fract((p3.x + p3.y) * p3.z);
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, -0.15, 1.0);

          // Makoto Shinkai golden-hour anime sky palette
          vec3 dayZenith = vec3(0.22, 0.50, 0.90);
          vec3 dayMid = vec3(0.92, 0.72, 0.78);
          vec3 dayHorizon = vec3(1.0, 0.85, 0.62);
          vec3 dayCol = mix(dayHorizon, dayMid, smoothstep(0.0, 0.28, h));
          dayCol = mix(dayCol, dayZenith, smoothstep(0.22, 0.80, h));

          // Dreamy indigo-violet starry night sky palette
          vec3 nightZenith = vec3(0.03, 0.055, 0.16);
          vec3 nightMid = vec3(0.085, 0.125, 0.30);
          vec3 nightHorizon = vec3(0.15, 0.20, 0.36);
          vec3 nightCol = mix(nightHorizon, nightMid, smoothstep(0.0, 0.3, h));
          nightCol = mix(nightCol, nightZenith, smoothstep(0.24, 0.84, h));

          // Solar Mie atmospheric scattering glow + pastel horizon band
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          dayCol += vec3(1.0, 0.80, 0.46) * pow(sunDot, 6.0) * 0.45;
          dayCol += vec3(1.0, 0.92, 0.72) * pow(sunDot, 42.0) * 0.58;

          // Lunar cool silver atmospheric scatter
          float moonDot = max(dot(dir, normalize(uMoonDir)), 0.0);
          nightCol += vec3(0.48, 0.65, 0.96) * pow(moonDot, 10.0) * 0.36;
          nightCol += vec3(0.78, 0.88, 1.0) * pow(moonDot, 58.0) * 0.38;

          // Twinkling 4-point anime stars & periodic shooting stars at night
          if (uNightFactor > 0.02 && h > 0.02) {
            vec3 cell = floor(dir * 165.0);
            float n = hash13(cell);
            if (n > 0.985) {
              vec3 cellCenter = normalize(cell + 0.5);
              vec3 diff = (dir - cellCenter) * 165.0;
              float d = length(diff);
              float starShape = smoothstep(0.34, 0.02, d);
              // 4-point anime sparkle cross on the brightest stars
              float sparkleCross = 0.0;
              if (n > 0.994) {
                sparkleCross = exp(-abs(diff.x) * 16.0) * exp(-abs(diff.y) * 3.5) +
                               exp(-abs(diff.y) * 16.0) * exp(-abs(diff.x) * 3.5);
              }
              float twinkle = 0.62 + 0.38 * sin(uTime * (2.2 + fract(n * 37.0) * 3.2) + n * 120.0);
              float elevFade = smoothstep(0.02, 0.22, h);
              vec3 starTint = mix(vec3(0.84, 0.92, 1.0), vec3(1.0, 0.92, 0.82), fract(n * 19.0));
              nightCol += starTint * (starShape + sparkleCross * 0.65) * twinkle * elevFade * 1.55;
            }

            // Periodic Makoto Shinkai shooting star arc
            float meteorCycle = mod(uTime * 0.22, 1.0);
            if (meteorCycle < 0.28) {
              float mt = meteorCycle / 0.28;
              vec3 mStart = vec3(-0.35, 0.52, -0.78);
              vec3 mEnd = vec3(0.22, 0.28, -0.93);
              vec3 mHead = normalize(mix(mStart, mEnd, mt));
              vec3 mTail = normalize(mix(mStart, mEnd, max(0.0, mt - 0.16)));
              vec3 seg = mHead - mTail;
              float segLenSq = max(dot(seg, seg), 0.0001);
              float proj = clamp(dot(dir - mTail, seg) / segLenSq, 0.0, 1.0);
              float distToLine = length(dir - (mTail + seg * proj));
              float trail = exp(-distToLine * 280.0) * proj * sin(mt * 3.14159);
              nightCol += vec3(0.95, 0.96, 1.0) * trail * 2.2;
            }
          }

          vec3 col = mix(dayCol, nightCol, uNightFactor);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);

  // 1b. Perfect 3D Celestial Sun (glowing disc + dual corona sprites)
  const sunGroup = new THREE.Group();
  const sunDiscMat = track(
    new THREE.MeshBasicMaterial({
      color: '#fff9df',
      fog: false,
      transparent: true,
      opacity: 1,
    }),
  );
  const sunDisc = new THREE.Mesh(track(new THREE.SphereGeometry(3.1, 32, 24)), sunDiscMat);
  sunGroup.add(sunDisc);

  const sunInnerCoronaMat = track(
    new THREE.SpriteMaterial({
      map: textures.sunHaloMap,
      color: '#ffe39a',
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  const sunInnerCorona = new THREE.Sprite(sunInnerCoronaMat);
  sunInnerCorona.scale.set(17, 17, 1);
  sunGroup.add(sunInnerCorona);

  const sunOuterCoronaMat = track(
    new THREE.SpriteMaterial({
      map: textures.sunHaloMap,
      color: '#ffae52',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  const sunOuterCorona = new THREE.Sprite(sunOuterCoronaMat);
  sunOuterCorona.scale.set(36, 36, 1);
  sunGroup.add(sunOuterCorona);
  group.add(sunGroup);

  // 1c. Perfect 3D Celestial Moon (detailed lunar surface texture + silver-blue halo)
  const moonGroup = new THREE.Group();
  const moonOrbMat = track(
    new THREE.MeshBasicMaterial({
      map: textures.moonMap,
      color: '#f4f7ff',
      fog: false,
      transparent: true,
      opacity: 0,
    }),
  );
  const moonOrb = new THREE.Mesh(track(new THREE.SphereGeometry(3.0, 32, 24)), moonOrbMat);
  moonOrb.rotation.y = -Math.PI * 0.42; // Show richly cratered lunar seas toward viewer
  moonGroup.add(moonOrb);

  const moonHaloMat = track(
    new THREE.SpriteMaterial({
      map: textures.sunHaloMap,
      color: '#9ec4ff',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  const moonHalo = new THREE.Sprite(moonHaloMat);
  moonHalo.scale.set(20, 20, 1);
  moonGroup.add(moonHalo);
  group.add(moonGroup);

  // 2. Sculpted Meadow Terrain
  const terrainGeo = track(new THREE.PlaneGeometry(110, 110, 96, 96));
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    posAttr.setY(i, groundHeightAt(x, z));
  }
  terrainGeo.computeVertexNormals();

  const terrainMat = track(
    applyAnimeCelShading(
      new THREE.MeshStandardMaterial({
        map: textures.meadowMap,
        color: '#759d48',
        roughness: 0.9,
        metalness: 0.0,
      }),
      { shadowTint: '#48685c', rimColor: '#fff4c2', rimStrength: 0.2, celSteps: 3.5, bandSoftness: 0.1 },
    ),
  );
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  group.add(terrain);

  // 3. Winding Cobblestone Path Ribbon (offset cleanly above terrain with polygonOffset)
  const pathSegments = 70;
  const pathWidth = 2.4;
  const pathVerts: number[] = [];
  const pathUvs: number[] = [];
  const pathIndices: number[] = [];

  for (let i = 0; i <= pathSegments; i++) {
    const t = i / pathSegments;
    const z = 16 - t * 34.5; // +16 foreground to -18.5 wooden gate
    const cx = pathCenterXAt(z);
    const leftX = cx - pathWidth * 0.5;
    const rightX = cx + pathWidth * 0.5;
    const yL = groundHeightAt(leftX, z) + 0.025;
    const yR = groundHeightAt(rightX, z) + 0.025;

    pathVerts.push(leftX, yL, z, rightX, yR, z);
    pathUvs.push(0, t * 8, 1, t * 8);

    if (i < pathSegments) {
      const base = i * 2;
      pathIndices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }
  const pathGeo = track(new THREE.BufferGeometry());
  pathGeo.setAttribute('position', new THREE.Float32BufferAttribute(pathVerts, 3));
  pathGeo.setAttribute('uv', new THREE.Float32BufferAttribute(pathUvs, 2));
  pathGeo.setIndex(pathIndices);
  pathGeo.computeVertexNormals();

  const pathMat = track(
    applyAnimeCelShading(
      new THREE.MeshStandardMaterial({
        map: textures.cobbleMap,
        bumpMap: textures.cobbleBump,
        bumpScale: 0.08,
        roughness: 0.82,
        metalness: 0.03,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
      { shadowTint: '#7a6f8a', rimColor: '#ffecc2', rimStrength: 0.24, celSteps: 3.2 },
    ),
  );
  const cobblePath = new THREE.Mesh(pathGeo, pathMat);
  cobblePath.receiveShadow = true;
  group.add(cobblePath);

  // 4. Manicured Curved Boxwood Hedges Flanking the Path
  const hedgeMat = track(
    applyAnimeCelShading(
      new THREE.MeshStandardMaterial({
        map: textures.hedgeMap,
        color: '#528034',
        roughness: 0.86,
        metalness: 0.0,
      }),
      { shadowTint: '#36584b', rimColor: '#e7ffae', rimStrength: 0.34, celSteps: 3.0 },
    ),
  );

  [-1, 1].forEach((side) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      const z = 13.5 - t * 30.8;
      const x = pathCenterXAt(z) + side * 1.48;
      const y = groundHeightAt(x, z) + 0.24;
      pts.push(new THREE.Vector3(x, y, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const hedgeGeo = track(new THREE.TubeGeometry(curve, 52, 0.34, 8, false));
    hedgeGeo.scale(1, 0.85, 1);
    const hedge = new THREE.Mesh(hedgeGeo, hedgeMat);
    hedge.castShadow = true;
    hedge.receiveShadow = true;
    group.add(hedge);
  });

  // 5. Rustic Arched Wooden Garden Gate & Stone Wall at z = -18.5
  const gateGroup = new THREE.Group();
  const gateX = pathCenterXAt(-18.5);
  const gateY = groundHeightAt(gateX, -18.5);
  gateGroup.position.set(gateX, gateY, -18.5);

  const stoneWallMat = track(
    applyAnimeCelShading(
      new THREE.MeshStandardMaterial({ map: textures.stuccoMap, color: '#9c8f83', roughness: 0.9 }),
      { shadowTint: '#6c6884', rimColor: '#ffefc7', rimStrength: 0.25, celSteps: 3.0 },
    ),
  );
  const woodGateMat = track(
    applyAnimeCelShading(
      new THREE.MeshStandardMaterial({ map: textures.woodMap, color: '#8a6242', roughness: 0.76 }),
      { shadowTint: '#593e46', rimColor: '#ffe0ab', rimStrength: 0.3, celSteps: 3.0 },
    ),
  );

  // Left & Right Stone Walls extending outward
  const wallGeo = track(new THREE.BoxGeometry(11.0, 2.0, 0.75));
  const leftWall = new THREE.Mesh(wallGeo, stoneWallMat);
  leftWall.position.set(-7.3, 1.0, 0);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  const rightWall = new THREE.Mesh(wallGeo, stoneWallMat);
  rightWall.position.set(7.3, 1.0, 0);
  rightWall.castShadow = true;
  rightWall.receiveShadow = true;
  gateGroup.add(leftWall, rightWall);

  // Stone Gate Pillars + Caps + Warm Lanterns
  const pillarGeo = track(new THREE.BoxGeometry(0.9, 2.8, 0.9));
  const capGeo = track(new THREE.BoxGeometry(1.1, 0.2, 1.1));
  const lanternMat = track(new THREE.MeshBasicMaterial({ color: '#ffd984' }));
  [-1.8, 1.8].forEach((px) => {
    const pillar = new THREE.Mesh(pillarGeo, stoneWallMat);
    pillar.position.set(px, 1.4, 0);
    pillar.castShadow = true;
    const cap = new THREE.Mesh(capGeo, stoneWallMat);
    cap.position.set(px, 2.88, 0);
    const glow = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.3, 0.24)), lanternMat);
    glow.position.set(px, 3.15, 0);
    gateGroup.add(pillar, cap, glow);
  });

  // Arched Double Wooden Gate Doors
  const doorShape = new THREE.Shape();
  doorShape.moveTo(0, 0);
  doorShape.lineTo(1.3, 0);
  doorShape.lineTo(1.3, 1.9);
  doorShape.quadraticCurveTo(0.65, 2.55, 0, 2.45);
  doorShape.closePath();
  const doorGeo = track(new THREE.ExtrudeGeometry(doorShape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02 }));

  const leftDoor = new THREE.Mesh(doorGeo, woodGateMat);
  leftDoor.position.set(-1.32, 0.05, -0.05);
  leftDoor.rotation.y = 0.22; // Slightly welcomingly ajar
  leftDoor.castShadow = true;

  const rightDoor = new THREE.Mesh(doorGeo, woodGateMat);
  rightDoor.scale.x = -1;
  rightDoor.position.set(1.32, 0.05, -0.05);
  rightDoor.rotation.y = -0.18;
  rightDoor.castShadow = true;
  gateGroup.add(leftDoor, rightDoor);
  group.add(gateGroup);

  // 6. Small Garden Path Lantern Posts (warm golden accents)
  const postMat = track(
    applyAnimeCelShading(
      new THREE.MeshStandardMaterial({ color: '#3b332c', roughness: 0.65, metalness: 0.35 }),
      { shadowTint: '#36324d', rimColor: '#ffe09e', rimStrength: 0.32, celSteps: 3.0 },
    ),
  );
  const lampPostGeo = track(new THREE.CylinderGeometry(0.04, 0.06, 1.05, 7));
  const lampHeadGeo = track(new THREE.SphereGeometry(0.11, 10, 8));
  const lampCoords: [number, number][] = [
    [-2.1, 8.2],
    [2.1, 3.5],
    [-2.0, -4.8],
    [2.0, -9.5],
  ];
  lampCoords.forEach(([lx, lz]) => {
    const px = pathCenterXAt(lz) + lx;
    const py = groundHeightAt(px, lz);
    const post = new THREE.Mesh(lampPostGeo, postMat);
    post.position.set(px, py + 0.52, lz);
    post.castShadow = true;
    const bulb = new THREE.Mesh(lampHeadGeo, lanternMat);
    bulb.position.set(px, py + 1.1, lz);
    group.add(post, bulb);
  });

  let gateLight: THREE.PointLight | null = null;
  if (!isSoftwareGl) {
    gateLight = new THREE.PointLight('#ffbd59', 2.4, 15, 1.5);
    gateLight.position.set(gateX, gateY + 2.8, -17.8);
    group.add(gateLight);
  }

  // 7. Realistic Countryside Trees (furrowed bark trunks, buttress roots, swaying limbs, rustling leaves, falling foliage)
  const trees = buildCountrysideTrees(textures);
  group.add(trees.group);

  // 8. InstancedMesh Meadow Grass Blades with GPU Wind Sway Shader
  const grassCount = 2600;
  const bladeGeo = track(new THREE.ConeGeometry(0.036, 0.36, 3, 2));
  bladeGeo.translate(0, 0.18, 0);

  const windUniform = { value: 0 };
  const grassMat = track(
    new THREE.MeshStandardMaterial({
      color: '#67963d',
      roughness: 0.76,
      metalness: 0.0,
    }),
  );
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniform;
    shader.vertexShader =
      `uniform float uTime;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float hFactor = clamp(position.y / 0.36, 0.0, 1.0);
        vec4 wp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float gustWave = sin(uTime * 0.85 + wp.x * 0.18 + wp.z * 0.15) * 0.5 + 0.5;
        float sway = (sin(uTime * 1.75 + wp.x * 0.42 + wp.z * 0.34) * 0.085 + gustWave * 0.065) * hFactor * hFactor;
        transformed.x += sway;
        transformed.z += sway * 0.52;
        `,
      );
  };
  applyAnimeCelShading(grassMat, {
    shadowTint: '#3d634d',
    rimColor: '#e8ffa6',
    rimStrength: 0.38,
    celSteps: 3.0,
    cacheTag: 'wind-grass',
  });

  const grassMesh = new THREE.InstancedMesh(bladeGeo, grassMat, grassCount);
  grassMesh.frustumCulled = false;
  grassMesh.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const grassTint = new THREE.Color();
  let placed = 0;
  let attempts = 0;
  while (placed < grassCount && attempts < grassCount * 4) {
    attempts++;
    const x = (Math.random() - 0.5) * 34;
    const z = (Math.random() - 0.5) * 34 - 1.5;
    if (Math.abs(x - pathCenterXAt(z)) < 1.55) continue;
    if (x < -8.2 && x > -15.5 && z < -1.2 && z > -8.2) continue; // Skip inside cottage

    const y = groundHeightAt(x, z);
    dummy.position.set(x, y, z);
    dummy.rotation.set((Math.random() - 0.5) * 0.25, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.25);
    const s = 0.7 + Math.random() * 0.85;
    dummy.scale.set(s, s * (0.85 + Math.random() * 0.5), s);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(placed, dummy.matrix);

    grassTint.setHSL(0.24 + (Math.random() - 0.5) * 0.04, 0.44 + Math.random() * 0.14, 0.34 + Math.random() * 0.12);
    grassMesh.setColorAt(placed, grassTint);
    placed++;
  }
  grassMesh.count = placed;
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  grassMesh.computeBoundingSphere();
  group.add(grassMesh);

  // 9. InstancedMesh Ambient Meadow Wildflowers (adds rich lush carpet without extra draw calls)
  const wildCount = 240;
  const wildGeo = track(new THREE.DodecahedronGeometry(0.085, 0));
  const wildMat = track(
    applyAnimeCelShading(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        roughness: 0.62,
      }),
      { shadowTint: '#7e6f9e', rimColor: '#fff5cc', rimStrength: 0.42, celSteps: 3.0 },
    ),
  );
  const wildMesh = new THREE.InstancedMesh(wildGeo, wildMat, wildCount);
  wildMesh.frustumCulled = false;
  const wildPalette = ['#fff6d6', '#f9c23c', '#f48fa8', '#b194eb', '#e85a47'];
  let wPlaced = 0;
  let wTries = 0;
  while (wPlaced < wildCount && wTries < wildCount * 4) {
    wTries++;
    const x = (Math.random() - 0.5) * 28;
    const z = (Math.random() - 0.5) * 28 - 1.5;
    if (Math.abs(x - pathCenterXAt(z)) < 1.7) continue;
    if (x < -8.2 && x > -15.5 && z < -1.2 && z > -8.2) continue;

    const y = groundHeightAt(x, z) + 0.14 + Math.random() * 0.14;
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, Math.random() * Math.PI, 0);
    dummy.scale.setScalar(0.75 + Math.random() * 0.65);
    dummy.updateMatrix();
    wildMesh.setMatrixAt(wPlaced, dummy.matrix);
    grassTint.set(wildPalette[wPlaced % wildPalette.length]);
    wildMesh.setColorAt(wPlaced, grassTint);
    wPlaced++;
  }
  wildMesh.count = wPlaced;
  wildMesh.instanceMatrix.needsUpdate = true;
  if (wildMesh.instanceColor) wildMesh.instanceColor.needsUpdate = true;
  wildMesh.computeBoundingSphere();
  group.add(wildMesh);

  // 10. Diagonal Makoto Shinkai Anime Sunbeam / Moonbeam Shafts
  const sunbeamSpecs: { x: number; z: number; radius: number; phase: number }[] = [
    { x: -3.2, z: -2.0, radius: 2.3, phase: 0.2 },
    { x: 4.5, z: 2.8, radius: 2.6, phase: 1.8 },
    { x: -0.5, z: -9.5, radius: 2.9, phase: 3.4 },
    { x: -8.2, z: 4.6, radius: 2.1, phase: 4.9 },
  ];
  const sunbeamGeo = track(new THREE.ConeGeometry(1, 22, 16, 1, true));
  const sunbeamMats: THREE.MeshBasicMaterial[] = [];
  const sunbeamMeshes: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number }[] = [];
  const _dayBeamCol = new THREE.Color('#ffdf94');
  const _nightBeamCol = new THREE.Color('#9ac4ff');

  sunbeamSpecs.forEach((spec) => {
    const bMat = track(
      new THREE.MeshBasicMaterial({
        color: '#ffdf94',
        transparent: true,
        opacity: 0.045,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
        fog: false,
      }),
    );
    sunbeamMats.push(bMat);
    const shaft = new THREE.Mesh(sunbeamGeo, bMat);
    shaft.position.set(spec.x, 8.2, spec.z);
    shaft.scale.set(spec.radius, 1, spec.radius);
    shaft.rotation.set(0.32, 0.25, -0.34);
    group.add(shaft);
    sunbeamMeshes.push({ mesh: shaft, mat: bMat, phase: spec.phase });
  });

  return {
    group,
    update: (elapsed: number, nightFactor: number) => {
      windUniform.value = elapsed;
      trees.update(elapsed);

      skyTimeUniform.value = elapsed;
      skyNightUniform.value = nightFactor;

      // Sun arcs smoothly downward below horizon during Night
      _currSunDir.copy(SUN_DIR);
      _currSunDir.y -= nightFactor * 0.48;
      _currSunDir.normalize();
      skySunDirUniform.value.copy(_currSunDir);
      sunGroup.position.copy(_currSunDir).multiplyScalar(92);
      const dayVis = Math.max(0, 1 - nightFactor * 1.15);
      sunGroup.visible = dayVis > 0.02;
      sunDiscMat.opacity = dayVis;
      sunInnerCoronaMat.opacity = 0.92 * dayVis;
      sunOuterCoronaMat.opacity = 0.44 * dayVis * (0.95 + Math.sin(elapsed * 1.3) * 0.05);

      // Moon rises gracefully into the starry sky as Night deepens
      _currMoonDir.copy(MOON_DIR);
      _currMoonDir.y -= (1 - nightFactor) * 0.48;
      _currMoonDir.normalize();
      skyMoonDirUniform.value.copy(_currMoonDir);
      moonGroup.position.copy(_currMoonDir).multiplyScalar(90);
      const nightVis = Math.max(0, nightFactor * 1.1 - 0.05);
      moonGroup.visible = nightVis > 0.02;
      moonOrbMat.opacity = Math.min(1, nightVis);
      moonHaloMat.opacity = 0.48 * Math.min(1, nightVis);

      // Gentle anime god-ray shimmer (golden sunbeams by day, silver moonbeams by night)
      for (let i = 0; i < sunbeamMeshes.length; i++) {
        const sb = sunbeamMeshes[i];
        sb.mat.color.copy(_dayBeamCol).lerp(_nightBeamCol, nightFactor);
        const baseOp = THREE.MathUtils.lerp(0.042, 0.026, nightFactor);
        sb.mat.opacity = baseOp * (0.72 + 0.28 * Math.sin(elapsed * 0.65 + sb.phase));
      }

      if (gateLight) {
        gateLight.intensity = 2.2 + nightFactor * 3.6;
      }
    },
    dispose: () => {
      trees.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}
