import * as THREE from 'three';
import { applyAnimeCelShading, createAnimeOutlineMaterial } from './AnimeMaterials';
import { groundHeightAt } from './gardenMath';
import { GardenTextureSet } from './textures';

export interface CottageHandle {
  group: THREE.Group;
  update: (elapsed: number, nightFactor: number) => void;
  dispose: () => void;
}

export function buildCottage(textures: GardenTextureSet, isSoftwareGl: boolean): CottageHandle {
  const group = new THREE.Group();
  const cx = -11.8;
  const cz = -4.6;
  const baseY = groundHeightAt(cx, cz);
  group.position.set(cx, baseY, cz);
  group.rotation.y = 0.56; // Angled warmly toward the cobblestone path

  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const cottageOutlineMat = track(createAnimeOutlineMaterial('#3b241d', 0.015));

  // Rich Anime Cel-Shaded Storybook Materials
  const stuccoMat = track(
    applyAnimeCelShading(
      new THREE.MeshStandardMaterial({
        map: textures.stuccoMap,
        color: '#f8eedc',
        roughness: 0.86,
        metalness: 0.02,
      }),
      { shadowTint: '#9a8286', rimColor: '#fff2cf', rimStrength: 0.34, celSteps: 3.0 },
    ),
  );
  const stoneMat = track(
    applyAnimeCelShading(
      new THREE.MeshStandardMaterial({
        map: textures.cobbleMap,
        bumpMap: textures.cobbleBump,
        bumpScale: 0.05,
        color: '#afa497',
        roughness: 0.9,
        metalness: 0.03,
      }),
      { shadowTint: '#6c6882', rimColor: '#ffedc7', rimStrength: 0.25, celSteps: 3.0 },
    ),
  );
  const dressedStoneMat = track(
    applyAnimeCelShading(
      new THREE.MeshStandardMaterial({
        map: textures.stuccoMap,
        color: '#c4b9aa',
        roughness: 0.84,
        metalness: 0.02,
      }),
      { shadowTint: '#7a728a', rimColor: '#fff1cf', rimStrength: 0.28, celSteps: 3.0 },
    ),
  );
  const timberMat = track(
    applyAnimeCelShading(
      new THREE.MeshStandardMaterial({
        map: textures.woodMap,
        color: '#6e4a2e',
        roughness: 0.72,
        metalness: 0.04,
      }),
      { shadowTint: '#4f3542', rimColor: '#ffdca3', rimStrength: 0.32, celSteps: 3.0 },
    ),
  );
  const darkTimberMat = track(
    applyAnimeCelShading(
      new THREE.MeshStandardMaterial({
        map: textures.woodMap,
        color: '#523421',
        roughness: 0.76,
        metalness: 0.04,
      }),
      { shadowTint: '#3d2838', rimColor: '#ffd59e', rimStrength: 0.28, celSteps: 3.0 },
    ),
  );
  const shutterMat = track(
    applyAnimeCelShading(
      new THREE.MeshStandardMaterial({
        map: textures.woodMap,
        color: '#638460', // Sage-olive storybook wooden shutters
        roughness: 0.7,
        metalness: 0.02,
      }),
      { shadowTint: '#3e595a', rimColor: '#e2ffc4', rimStrength: 0.34, celSteps: 3.0 },
    ),
  );
  const ironMat = track(
    new THREE.MeshStandardMaterial({
      color: '#2b2928',
      roughness: 0.42,
      metalness: 0.78,
    }),
  );
  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: '#d9a441',
      roughness: 0.28,
      metalness: 0.88,
    }),
  );
  const roofMat = track(
    applyAnimeCelShading(
      new THREE.MeshStandardMaterial({
        map: textures.roofMap,
        color: '#7c5548',
        roughness: 0.8,
        metalness: 0.04,
      }),
      { shadowTint: '#644348', rimColor: '#ffe0ba', rimStrength: 0.36, celSteps: 3.0 },
    ),
  );
  const terracottaMat = track(
    applyAnimeCelShading(
      new THREE.MeshStandardMaterial({
        color: '#cc6a45',
        roughness: 0.74,
        metalness: 0.02,
      }),
      { shadowTint: '#7a3b44', rimColor: '#ffdcb8', rimStrength: 0.35, celSteps: 3.0 },
    ),
  );
  const windowGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: '#ffe5a8',
      emissive: '#ffaa3b',
      emissiveIntensity: 1.5,
      roughness: 0.18,
    }),
  );
  const lanternGlowMat = track(
    new THREE.MeshBasicMaterial({
      color: '#ffd478',
    }),
  );
  const ivyBushMat = track(
    applyAnimeCelShading(
      new THREE.MeshStandardMaterial({
        map: textures.hedgeMap,
        color: '#4e7e34',
        roughness: 0.76,
      }),
      { shadowTint: '#3c5838', rimColor: '#e4ffad', rimStrength: 0.36, celSteps: 3.0 },
    ),
  );
  const ivySprayMat = track(
    applyAnimeCelShading(
      new THREE.MeshStandardMaterial({
        map: textures.leafClusterMap,
        alphaTest: 0.42,
        side: THREE.DoubleSide,
        color: '#93c258',
        roughness: 0.62,
      }),
      { shadowTint: '#3c5848', rimColor: '#ebffb3', rimStrength: 0.4, celSteps: 3.0 },
    ),
  );

  // 1. Stepped Fieldstone Foundation Plinth (seated firmly into sloped meadow)
  const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(6.8, 0.8, 5.2)), stoneMat);
  plinth.position.set(0, 0.18, 0);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const sidePlinth = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 0.75, 3.3)), stoneMat);
  sidePlinth.position.set(3.8, 0.15, -0.35);
  sidePlinth.castShadow = true;
  sidePlinth.receiveShadow = true;
  group.add(sidePlinth);

  // 2. Main Two-Story Cottage Plaster Body + Side Reading Wing + Anime Ink Outlines
  const mainBodyGeo = track(new THREE.BoxGeometry(6.0, 4.1, 4.6));
  const mainBody = new THREE.Mesh(mainBodyGeo, stuccoMat);
  mainBody.position.set(0, 2.55, 0);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  const mainBodyOutline = new THREE.Mesh(mainBodyGeo, cottageOutlineMat);
  mainBodyOutline.position.copy(mainBody.position);
  group.add(mainBody, mainBodyOutline);

  const sideWingGeo = track(new THREE.BoxGeometry(2.3, 2.95, 2.9));
  const sideWing = new THREE.Mesh(sideWingGeo, stuccoMat);
  sideWing.position.set(3.75, 1.98, -0.35);
  sideWing.castShadow = true;
  sideWing.receiveShadow = true;
  const sideWingOutline = new THREE.Mesh(sideWingGeo, cottageOutlineMat);
  sideWingOutline.position.copy(sideWing.position);
  group.add(sideWing, sideWingOutline);

  // Alternating Dressed Corner Stone Quoins on front & rear corners
  const quoinGeo = track(new THREE.BoxGeometry(0.42, 0.28, 0.42));
  const cornerCoords: [number, number][] = [
    [-2.92, 2.22],
    [2.92, 2.22],
    [-2.92, -2.22],
    [2.92, -2.22],
  ];
  cornerCoords.forEach(([qx, qz]) => {
    for (let tier = 0; tier < 7; tier++) {
      const q = new THREE.Mesh(quoinGeo, dressedStoneMat);
      q.position.set(qx, 0.72 + tier * 0.34, qz);
      q.scale.set(tier % 2 === 0 ? 1.18 : 0.88, 1, tier % 2 === 0 ? 0.88 : 1.18);
      q.castShadow = true;
      group.add(q);
    }
  });

  // 3. Half-Timbered Tudor Beams & Story Belt
  const postGeo = track(new THREE.BoxGeometry(0.22, 4.15, 0.22));
  cornerCoords.forEach(([bx, bz]) => {
    const post = new THREE.Mesh(postGeo, darkTimberMat);
    post.position.set(bx, 2.58, bz);
    post.castShadow = true;
    group.add(post);
  });

  const beltBeam = new THREE.Mesh(track(new THREE.BoxGeometry(6.22, 0.22, 4.82)), darkTimberMat);
  beltBeam.position.set(0, 2.58, 0);
  beltBeam.castShadow = true;
  group.add(beltBeam);

  // Vertical & diagonal half-timber studs on upper front & side walls
  const studGeo = track(new THREE.BoxGeometry(0.14, 1.95, 0.14));
  [-2.1, -0.35, 2.05].forEach((sx) => {
    const stud = new THREE.Mesh(studGeo, darkTimberMat);
    stud.position.set(sx, 3.62, 2.29);
    group.add(stud);
  });
  const braceGeo = track(new THREE.BoxGeometry(0.12, 1.35, 0.12));
  [
    [-2.5, 3.55, 2.29, 0.55],
    [2.5, 3.55, 2.29, -0.55],
  ].forEach(([x, y, z, rz]) => {
    const brace = new THREE.Mesh(braceGeo, darkTimberMat);
    brace.position.set(x, y, z);
    brace.rotation.z = rz;
    group.add(brace);
  });

  // 4. Steep Storybook Bell-Cast Main Roof & Gable Infill + Bargeboard Trim
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-3.65, -0.15);
  roofShape.quadraticCurveTo(-2.1, 0.65, 0, 2.75);
  roofShape.quadraticCurveTo(2.1, 0.65, 3.65, -0.15);
  roofShape.lineTo(3.45, -0.35);
  roofShape.quadraticCurveTo(1.95, 0.42, 0, 2.38);
  roofShape.quadraticCurveTo(-1.95, 0.42, -3.45, -0.35);
  roofShape.closePath();

  const roofGeo = track(
    new THREE.ExtrudeGeometry(roofShape, {
      depth: 5.5,
      bevelEnabled: true,
      bevelSize: 0.04,
      bevelThickness: 0.04,
      curveSegments: 12,
    }),
  );
  roofGeo.translate(0, 0, -2.75);
  const mainRoof = new THREE.Mesh(roofGeo, roofMat);
  mainRoof.position.set(0, 4.62, 0);
  mainRoof.castShadow = true;
  mainRoof.receiveShadow = true;
  const mainRoofOutline = new THREE.Mesh(roofGeo, cottageOutlineMat);
  mainRoofOutline.position.copy(mainRoof.position);
  group.add(mainRoof, mainRoofOutline);

  // Decorative dark timber ridge beam & gable bargeboards
  const ridgeCap = new THREE.Mesh(track(new THREE.BoxGeometry(0.26, 0.24, 5.7)), darkTimberMat);
  ridgeCap.position.set(0, 7.35, 0);
  group.add(ridgeCap);

  const gableShape = new THREE.Shape();
  gableShape.moveTo(-3.0, 0);
  gableShape.quadraticCurveTo(-1.5, 0.75, 0, 2.48);
  gableShape.quadraticCurveTo(1.5, 0.75, 3.0, 0);
  gableShape.closePath();
  const gableGeo = track(new THREE.ExtrudeGeometry(gableShape, { depth: 4.58, curveSegments: 10 }));
  gableGeo.translate(0, 0, -2.29);
  const gableWall = new THREE.Mesh(gableGeo, stuccoMat);
  gableWall.position.set(0, 4.6, 0);
  group.add(gableWall);

  // Cross-Gable Roof over the Cozy Side Reading Wing
  const wingRoofShape = new THREE.Shape();
  wingRoofShape.moveTo(-1.85, -0.1);
  wingRoofShape.lineTo(0, 1.55);
  wingRoofShape.lineTo(1.85, -0.1);
  wingRoofShape.lineTo(1.68, -0.25);
  wingRoofShape.lineTo(0, 1.32);
  wingRoofShape.lineTo(-1.68, -0.25);
  wingRoofShape.closePath();
  const wingRoofGeo = track(
    new THREE.ExtrudeGeometry(wingRoofShape, { depth: 2.85, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 }),
  );
  wingRoofGeo.translate(0, 0, -1.425);
  wingRoofGeo.rotateY(Math.PI / 2);
  const wingRoof = new THREE.Mesh(wingRoofGeo, roofMat);
  wingRoof.position.set(3.85, 3.45, -0.35);
  wingRoof.castShadow = true;
  const wingRoofOutline = new THREE.Mesh(wingRoofGeo, cottageOutlineMat);
  wingRoofOutline.position.copy(wingRoof.position);
  group.add(wingRoof, wingRoofOutline);

  const wingGableShape = new THREE.Shape();
  wingGableShape.moveTo(-1.45, 0);
  wingGableShape.lineTo(0, 1.32);
  wingGableShape.lineTo(1.45, 0);
  wingGableShape.closePath();
  const wingGableGeo = track(new THREE.ExtrudeGeometry(wingGableShape, { depth: 2.28 }));
  wingGableGeo.translate(0, 0, -1.14);
  wingGableGeo.rotateY(Math.PI / 2);
  const wingGable = new THREE.Mesh(wingGableGeo, stuccoMat);
  wingGable.position.set(3.75, 3.42, -0.35);
  group.add(wingGable);

  // 5. Pitched Roof Dormer Window (adds irresistible fairytale silhouette)
  const dormerGroup = new THREE.Group();
  dormerGroup.position.set(-1.35, 5.25, 1.48);
  const dormerBoxGeo = track(new THREE.BoxGeometry(1.15, 0.95, 1.1));
  const dormerBox = new THREE.Mesh(dormerBoxGeo, stuccoMat);
  dormerBox.castShadow = true;
  const dormerBoxOutline = new THREE.Mesh(dormerBoxGeo, cottageOutlineMat);
  const dormerRoofShape = new THREE.Shape();
  dormerRoofShape.moveTo(-0.75, 0);
  dormerRoofShape.lineTo(0, 0.65);
  dormerRoofShape.lineTo(0.75, 0);
  dormerRoofShape.lineTo(0.65, -0.08);
  dormerRoofShape.lineTo(0, 0.52);
  dormerRoofShape.lineTo(-0.65, -0.08);
  dormerRoofShape.closePath();
  const dormerRoofGeo = track(new THREE.ExtrudeGeometry(dormerRoofShape, { depth: 1.35 }));
  dormerRoofGeo.translate(0, 0, -0.62);
  const dormerRoof = new THREE.Mesh(dormerRoofGeo, roofMat);
  dormerRoof.position.set(0, 0.45, 0);
  dormerRoof.castShadow = true;
  const dormerRoofOutline = new THREE.Mesh(dormerRoofGeo, cottageOutlineMat);
  dormerRoofOutline.position.copy(dormerRoof.position);
  const dormerGlass = new THREE.Mesh(track(new THREE.PlaneGeometry(0.66, 0.62)), windowGlowMat);
  dormerGlass.position.set(0, -0.02, 0.56);
  const dormerFrame = new THREE.Mesh(track(new THREE.BoxGeometry(0.8, 0.74, 0.08)), darkTimberMat);
  dormerFrame.position.set(0, -0.02, 0.53);
  const dormerCrossV = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.66, 0.04)), darkTimberMat);
  dormerCrossV.position.set(0, -0.02, 0.58);
  dormerGroup.add(
    dormerBox,
    dormerBoxOutline,
    dormerRoof,
    dormerRoofOutline,
    dormerFrame,
    dormerGlass,
    dormerCrossV,
  );
  group.add(dormerGroup);

  // 6. Tapered Stone Chimney + Dual Terracotta Chimney Pots + Drifting Smoke
  const chimneyBase = new THREE.Mesh(track(new THREE.BoxGeometry(1.05, 2.2, 1.05)), stoneMat);
  chimneyBase.position.set(-2.05, 4.9, -0.85);
  chimneyBase.castShadow = true;
  const chimneyShaftGeo = track(new THREE.BoxGeometry(0.84, 2.2, 0.84));
  const chimneyShaft = new THREE.Mesh(chimneyShaftGeo, stoneMat);
  chimneyShaft.position.set(-2.05, 6.75, -0.85);
  chimneyShaft.castShadow = true;
  const chimneyShaftOutline = new THREE.Mesh(chimneyShaftGeo, cottageOutlineMat);
  chimneyShaftOutline.position.copy(chimneyShaft.position);
  const chimneyCap = new THREE.Mesh(track(new THREE.BoxGeometry(1.02, 0.16, 1.02)), dressedStoneMat);
  chimneyCap.position.set(-2.05, 7.9, -0.85);
  group.add(chimneyBase, chimneyShaft, chimneyShaftOutline, chimneyCap);

  const potProfile = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.14, 0),
    new THREE.Vector2(0.11, 0.28),
    new THREE.Vector2(0.15, 0.36),
    new THREE.Vector2(0.12, 0.38),
  ];
  const chimneyPotGeo = track(new THREE.LatheGeometry(potProfile, 12));
  [-0.2, 0.2].forEach((ox) => {
    const cPot = new THREE.Mesh(chimneyPotGeo, terracottaMat);
    cPot.position.set(-2.05 + ox, 7.96, -0.85);
    group.add(cPot);
  });

  const smokeMat = track(
    new THREE.MeshBasicMaterial({
      color: '#f8ead8',
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    }),
  );
  const smokeGeo = track(new THREE.SphereGeometry(0.24, 8, 8));
  const smokePuffs: { mesh: THREE.Mesh; offset: number }[] = [];
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(smokeGeo, smokeMat);
    puff.position.set(-2.05, 8.3 + i * 0.45, -0.85);
    group.add(puff);
    smokePuffs.push({ mesh: puff, offset: i / 6 });
  }

  // 7. Second-Story Covered Timber Balcony (matching the romantic cottage image)
  const balconyGroup = new THREE.Group();
  balconyGroup.position.set(1.05, 2.66, 2.3);

  const balconyDeck = new THREE.Mesh(track(new THREE.BoxGeometry(2.9, 0.16, 1.38)), darkTimberMat);
  balconyDeck.position.set(0, 0, 0.66);
  balconyDeck.castShadow = true;
  balconyGroup.add(balconyDeck);

  // Carved knee-brace brackets underneath balcony deck
  const bracketGeo = track(new THREE.BoxGeometry(0.14, 0.92, 0.14));
  [-1.08, 0, 1.08].forEach((bx) => {
    const br = new THREE.Mesh(bracketGeo, darkTimberMat);
    br.position.set(bx, -0.4, 0.38);
    br.rotation.x = 0.65;
    balconyGroup.add(br);
  });

  // Balcony railings + corner canopy posts + pitched balcony eaves roof
  const railTop = new THREE.Mesh(track(new THREE.BoxGeometry(2.92, 0.09, 0.1)), timberMat);
  railTop.position.set(0, 0.92, 1.28);
  const railLeft = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.09, 1.34)), timberMat);
  railLeft.position.set(-1.4, 0.92, 0.66);
  const railRight = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.09, 1.34)), timberMat);
  railRight.position.set(1.4, 0.92, 0.66);
  balconyGroup.add(railTop, railLeft, railRight);

  const balusterGeo = track(new THREE.BoxGeometry(0.075, 0.84, 0.075));
  for (let i = 0; i < 9; i++) {
    const b = new THREE.Mesh(balusterGeo, timberMat);
    b.position.set(-1.24 + i * 0.31, 0.48, 1.28);
    balconyGroup.add(b);
  }
  const balPostGeo = track(new THREE.BoxGeometry(0.14, 1.98, 0.14));
  [-1.38, 1.38].forEach((px) => {
    const bp = new THREE.Mesh(balPostGeo, darkTimberMat);
    bp.position.set(px, 1.0, 1.26);
    bp.castShadow = true;
    balconyGroup.add(bp);
  });

  const balconyCanopy = new THREE.Mesh(track(new THREE.BoxGeometry(3.12, 0.12, 1.56)), roofMat);
  balconyCanopy.position.set(0, 1.96, 0.72);
  balconyCanopy.rotation.x = 0.24;
  balconyCanopy.castShadow = true;
  balconyGroup.add(balconyCanopy);

  // Trailing ivy & blossoms draping softly over balcony railing
  const balBushGeo = track(new THREE.DodecahedronGeometry(0.28, 1));
  [0.72, 1.05, 1.3, -1.18].forEach((bx, idx) => {
    const bush = new THREE.Mesh(balBushGeo, ivyBushMat);
    bush.position.set(bx, 0.85 - (idx % 2) * 0.15, 1.34);
    bush.scale.set(1.0, 1.15, 0.75);
    balconyGroup.add(bush);
  });
  group.add(balconyGroup);

  // 8. Arched Oak Entrance Door, Stone Hood Porch & Hanging Lantern
  const doorGroup = new THREE.Group();
  doorGroup.position.set(-1.42, 0.56, 2.31);

  // Arched stone doorway surround
  const archFrameShape = new THREE.Shape();
  archFrameShape.moveTo(-0.78, 0);
  archFrameShape.lineTo(-0.78, 1.48);
  archFrameShape.absarc(0, 1.48, 0.78, Math.PI, 0, true);
  archFrameShape.lineTo(0.78, 0);
  archFrameShape.lineTo(0.56, 0);
  archFrameShape.lineTo(0.56, 1.46);
  archFrameShape.absarc(0, 1.46, 0.56, 0, Math.PI, false);
  archFrameShape.lineTo(-0.56, 0);
  archFrameShape.closePath();

  const archFrame = new THREE.Mesh(
    track(new THREE.ExtrudeGeometry(archFrameShape, { depth: 0.22, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 })),
    dressedStoneMat,
  );
  archFrame.castShadow = true;
  doorGroup.add(archFrame);

  // Arched oak plank door panel
  const doorPanelShape = new THREE.Shape();
  doorPanelShape.moveTo(-0.55, 0);
  doorPanelShape.lineTo(-0.55, 1.46);
  doorPanelShape.absarc(0, 1.46, 0.55, Math.PI, 0, true);
  doorPanelShape.lineTo(0.55, 0);
  doorPanelShape.closePath();
  const doorPanel = new THREE.Mesh(
    track(new THREE.ExtrudeGeometry(doorPanelShape, { depth: 0.08 })),
    timberMat,
  );
  doorPanel.position.z = 0.06;
  doorGroup.add(doorPanel);

  // Wrought-iron strap hinges & brass ring handle
  const strapGeo = track(new THREE.BoxGeometry(0.42, 0.055, 0.03));
  [0.45, 1.25].forEach((hy) => {
    const strap = new THREE.Mesh(strapGeo, ironMat);
    strap.position.set(-0.3, hy, 0.15);
    doorGroup.add(strap);
  });
  const handleRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.06, 0.015, 8, 16)), brassMat);
  handleRing.position.set(0.36, 0.92, 0.16);
  doorGroup.add(handleRing);

  // Pitched stone-and-timber entrance porch canopy
  const porchRoofShape = new THREE.Shape();
  porchRoofShape.moveTo(-1.05, 0);
  porchRoofShape.lineTo(0, 0.62);
  porchRoofShape.lineTo(1.05, 0);
  porchRoofShape.lineTo(0.92, -0.1);
  porchRoofShape.lineTo(0, 0.48);
  porchRoofShape.lineTo(-0.92, -0.1);
  porchRoofShape.closePath();
  const porchRoof = new THREE.Mesh(
    track(new THREE.ExtrudeGeometry(porchRoofShape, { depth: 0.95, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 })),
    roofMat,
  );
  porchRoof.position.set(0, 2.25, -0.05);
  porchRoof.castShadow = true;
  doorGroup.add(porchRoof);

  // Timber porch corbels
  [-0.82, 0.82].forEach((px) => {
    const corbel = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.62, 0.11)), darkTimberMat);
    corbel.position.set(px, 1.98, 0.32);
    corbel.rotation.x = 0.68;
    doorGroup.add(corbel);
  });

  // Curved Cobblestone Entrance Steps
  const step1 = new THREE.Mesh(track(new THREE.CylinderGeometry(1.15, 1.22, 0.24, 18, 1, false, -Math.PI * 0.5, Math.PI)), stoneMat);
  step1.position.set(0, -0.35, 0.45);
  step1.receiveShadow = true;
  const step2 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.88, 0.95, 0.24, 18, 1, false, -Math.PI * 0.5, Math.PI)), dressedStoneMat);
  step2.position.set(0, -0.14, 0.3);
  step2.receiveShadow = true;
  doorGroup.add(step1, step2);

  // Hanging Wrought-Iron Porch Lantern beside door
  const bracketArm = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.05, 0.45)), ironMat);
  bracketArm.position.set(0.96, 1.98, 0.22);
  const lanternBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.09, 0.26, 6)), lanternGlowMat);
  lanternBody.position.set(0.96, 1.72, 0.4);
  const lanternRoof = new THREE.Mesh(track(new THREE.ConeGeometry(0.16, 0.12, 6)), ironMat);
  lanternRoof.position.set(0.96, 1.89, 0.4);
  doorGroup.add(bracketArm, lanternBody, lanternRoof);

  group.add(doorGroup);

  // 9. Storybook Multi-Pane Windows with Louvered Shutters & Flower Boxes
  const shutterGeo = track(new THREE.BoxGeometry(0.38, 1.08, 0.06));
  const sillGeo = track(new THREE.BoxGeometry(1.36, 0.1, 0.24));
  const boxGeo = track(new THREE.BoxGeometry(1.16, 0.22, 0.26));
  const miniBloomColors = ['#f05a6e', '#f7be34', '#f79ab4', '#ffffff'];

  const makeStorybookWindow = (
    x: number,
    y: number,
    z: number,
    rotY = 0,
    withFlowerBox = true,
  ) => {
    const win = new THREE.Group();
    win.position.set(x, y, z);
    win.rotation.y = rotY;

    const frame = new THREE.Mesh(track(new THREE.BoxGeometry(1.14, 1.16, 0.14)), darkTimberMat);
    const glass = new THREE.Mesh(track(new THREE.PlaneGeometry(0.92, 0.94)), windowGlowMat);
    glass.position.z = 0.08;

    const crossH = new THREE.Mesh(track(new THREE.BoxGeometry(0.96, 0.055, 0.05)), darkTimberMat);
    crossH.position.z = 0.09;
    const crossV = new THREE.Mesh(track(new THREE.BoxGeometry(0.055, 0.98, 0.05)), darkTimberMat);
    crossV.position.z = 0.09;

    const lintel = new THREE.Mesh(track(new THREE.BoxGeometry(1.32, 0.14, 0.18)), timberMat);
    lintel.position.set(0, 0.64, 0.04);
    const sill = new THREE.Mesh(sillGeo, dressedStoneMat);
    sill.position.set(0, -0.61, 0.08);

    // Open Wooden Shutters flanking left & right
    const leftShut = new THREE.Mesh(shutterGeo, shutterMat);
    leftShut.position.set(-0.78, 0, 0.06);
    leftShut.rotation.y = 0.22;
    const rightShut = new THREE.Mesh(shutterGeo, shutterMat);
    rightShut.position.set(0.78, 0, 0.06);
    rightShut.rotation.y = -0.22;

    win.add(frame, glass, crossH, crossV, lintel, sill, leftShut, rightShut);

    if (withFlowerBox) {
      const fBox = new THREE.Mesh(boxGeo, timberMat);
      fBox.position.set(0, -0.76, 0.16);
      win.add(fBox);

      const shrubGeo = track(new THREE.DodecahedronGeometry(0.14, 0));
      const dotGeo = track(new THREE.SphereGeometry(0.055, 6, 6));
      for (let k = 0; k < 5; k++) {
        const fx = -0.4 + k * 0.2;
        const leafPuff = new THREE.Mesh(shrubGeo, ivyBushMat);
        leafPuff.position.set(fx, -0.62, 0.18);
        win.add(leafPuff);

        const flMat = track(
          new THREE.MeshStandardMaterial({
            color: miniBloomColors[(k + Math.abs(Math.round(x))) % miniBloomColors.length],
            roughness: 0.45,
          }),
        );
        const fl = new THREE.Mesh(dotGeo, flMat);
        fl.position.set(fx + (k % 2 === 0 ? 0.04 : -0.04), -0.53, 0.22);
        win.add(fl);
      }
    }

    group.add(win);
  };

  makeStorybookWindow(1.15, 1.56, 2.31, 0, true);
  makeStorybookWindow(1.05, 3.66, 2.31, 0, false);
  makeStorybookWindow(-1.35, 3.66, 2.31, 0, true);
  makeStorybookWindow(3.75, 1.72, 1.12, 0, true); // Side reading wing front window
  makeStorybookWindow(4.92, 1.72, -0.35, Math.PI / 2, true); // Side reading wing east window
  makeStorybookWindow(3.01, 3.66, -0.35, Math.PI / 2, false);

  // Warm interior spill light from cottage windows
  let cottageLight: THREE.PointLight | null = null;
  if (!isSoftwareGl) {
    cottageLight = new THREE.PointLight('#ffae4a', 3.5, 16, 1.45);
    cottageLight.position.set(0.4, 2.4, 3.7);
    group.add(cottageLight);
  }

  // 10. Organic Climbing Ivy Vines & Leaf-Spray Clusters along Cottage Stone & Timber
  const vineCurve1 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.85, 0.3, 2.34),
    new THREE.Vector3(-2.95, 1.4, 2.38),
    new THREE.Vector3(-2.72, 2.55, 2.36),
    new THREE.Vector3(-2.92, 3.65, 2.34),
    new THREE.Vector3(-2.65, 4.55, 2.32),
  ]);
  const vineMesh1 = new THREE.Mesh(
    track(new THREE.TubeGeometry(vineCurve1, 16, 0.04, 6, false)),
    darkTimberMat,
  );
  group.add(vineMesh1);

  const ivySprayCards: { mesh: THREE.Mesh; baseRotZ: number; phase: number }[] = [];
  const vineSprayGeo = track(new THREE.PlaneGeometry(0.95, 0.95));
  for (let i = 0; i < 8; i++) {
    const p = vineCurve1.getPoint(i / 7);
    const card = new THREE.Mesh(vineSprayGeo, ivySprayMat);
    card.position.copy(p).add(new THREE.Vector3(0, 0, 0.08));
    const rz = i * 0.7;
    card.rotation.set(0.15, (i % 2 === 0 ? 0.25 : -0.25), rz);
    card.scale.setScalar(0.75 + (i % 3) * 0.18);
    group.add(card);
    ivySprayCards.push({ mesh: card, baseRotZ: rz, phase: i * 0.8 });
  }

  const vineCurve2 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.55, 0.3, 2.35),
    new THREE.Vector3(2.48, 1.45, 2.38),
    new THREE.Vector3(2.42, 2.66, 3.56),
    new THREE.Vector3(2.44, 3.65, 3.58),
  ]);
  const vineMesh2 = new THREE.Mesh(
    track(new THREE.TubeGeometry(vineCurve2, 14, 0.036, 6, false)),
    darkTimberMat,
  );
  group.add(vineMesh2);
  for (let i = 0; i < 6; i++) {
    const p = vineCurve2.getPoint(i / 5);
    const card = new THREE.Mesh(vineSprayGeo, ivySprayMat);
    card.position.copy(p).add(new THREE.Vector3(0.04, 0, 0.08));
    const rz = i * 0.9;
    card.rotation.set(0.1, 0.3, rz);
    card.scale.setScalar(0.72 + (i % 2) * 0.22);
    group.add(card);
    ivySprayCards.push({ mesh: card, baseRotZ: rz, phase: i * 1.1 + 2.0 });
  }

  // 11. Lathe-Turned Terracotta Amphora Pots & Blooms around Entrance Steps
  const amphoraPts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.15, 0),
    new THREE.Vector2(0.24, 0.16),
    new THREE.Vector2(0.21, 0.34),
    new THREE.Vector2(0.26, 0.4),
    new THREE.Vector2(0.21, 0.42),
  ];
  const amphoraGeo = track(new THREE.LatheGeometry(amphoraPts, 14));
  const potPositions: [number, number, number][] = [
    [-2.5, 0.35, 2.85],
    [-0.35, 0.35, 2.9],
    [2.65, 0.35, 2.75],
  ];
  potPositions.forEach(([px, py, pz], i) => {
    const pot = new THREE.Mesh(amphoraGeo, terracottaMat);
    pot.position.set(px, py, pz);
    pot.castShadow = true;
    group.add(pot);

    const foliage = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.24, 1)), ivyBushMat);
    foliage.position.set(px, py + 0.44, pz);
    group.add(foliage);

    const flowerDotMat = track(
      new THREE.MeshStandardMaterial({
        color: miniBloomColors[i % miniBloomColors.length],
        roughness: 0.42,
      }),
    );
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      const b = new THREE.Mesh(track(new THREE.SphereGeometry(0.065, 7, 7)), flowerDotMat);
      b.position.set(px + Math.cos(a) * 0.15, py + 0.56 + (k % 2) * 0.05, pz + Math.sin(a) * 0.15);
      group.add(b);
    }
  });

  // 12. Arched Storybook Picket Fence & Stone Pier flanking the Wing
  const picketGeo = track(new THREE.BoxGeometry(0.11, 0.92, 0.05));
  const fenceRailGeo = track(new THREE.BoxGeometry(2.6, 0.075, 0.06));
  const fenceGroup = new THREE.Group();
  fenceGroup.position.set(4.95, 0.05, -0.35);
  fenceGroup.rotation.y = -0.55;
  const rTop = new THREE.Mesh(fenceRailGeo, timberMat);
  rTop.position.set(1.28, 0.68, 0);
  const rBot = new THREE.Mesh(fenceRailGeo, timberMat);
  rBot.position.set(1.28, 0.26, 0);
  fenceGroup.add(rTop, rBot);
  for (let i = 0; i < 8; i++) {
    const picket = new THREE.Mesh(picketGeo, timberMat);
    const archDip = Math.sin((i / 7) * Math.PI) * 0.12;
    picket.position.set(i * 0.34, 0.46 - archDip * 0.5, 0);
    picket.scale.y = 1 - archDip;
    picket.castShadow = true;
    fenceGroup.add(picket);
  }
  const endPier = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 1.25, 0.46)), stoneMat);
  endPier.position.set(2.65, 0.6, 0);
  endPier.castShadow = true;
  const pierCap = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.14, 0.56)), dressedStoneMat);
  pierCap.position.set(2.65, 1.28, 0);
  fenceGroup.add(endPier, pierCap);
  group.add(fenceGroup);

  return {
    group,
    update: (elapsed: number, nightFactor: number) => {
      windowGlowMat.emissiveIntensity = 1.45 + nightFactor * 1.5;
      if (cottageLight) {
        cottageLight.intensity = 3.2 + nightFactor * 4.2;
      }
      smokePuffs.forEach((p) => {
        const cycle = (elapsed * 0.17 + p.offset) % 1;
        p.mesh.position.y = 8.25 + cycle * 2.9;
        p.mesh.position.x = -2.05 + Math.sin(elapsed * 0.8 + p.offset * 6) * 0.24 + cycle * 0.62;
        const s = 0.52 + cycle * 1.35;
        p.mesh.scale.setScalar(s);
      });
      ivySprayCards.forEach((card) => {
        card.mesh.rotation.z = card.baseRotZ + Math.sin(elapsed * 1.35 + card.phase) * 0.055;
      });
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
