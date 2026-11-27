import * as THREE from 'three';

export interface GardenTextureSet {
  meadowMap: THREE.CanvasTexture;
  cobbleMap: THREE.CanvasTexture;
  cobbleBump: THREE.CanvasTexture;
  sunflowerDiscMap: THREE.CanvasTexture;
  stuccoMap: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  roofMap: THREE.CanvasTexture;
  hedgeMap: THREE.CanvasTexture;
  barkMap: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  leafClusterMap: THREE.CanvasTexture;
  blossomClusterMap: THREE.CanvasTexture;
  singleLeafMap: THREE.CanvasTexture;
  petalVeinMap: THREE.CanvasTexture;
  leafVeinMap: THREE.CanvasTexture;
  moonMap: THREE.CanvasTexture;
  sunHaloMap: THREE.CanvasTexture;
  butterflyWingMaps: THREE.CanvasTexture[];
  glowSpriteMap: THREE.CanvasTexture;
  petalSpriteMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

export function createGardenTextures(maxAnisotropy: number): GardenTextureSet {
  const created: THREE.Texture[] = [];

  const registerColor = (canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = maxAnisotropy;
    tex.needsUpdate = true;
    created.push(tex);
    return tex;
  };

  const registerData = (canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = maxAnisotropy;
    tex.needsUpdate = true;
    created.push(tex);
    return tex;
  };

  // 1. Lush Meadow & Soil Texture
  const [mCan, mCtx] = makeCanvas(512, 512);
  mCtx.fillStyle = '#3f5d2b';
  mCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 1.5 + Math.random() * 5.5;
    const shade = Math.random();
    mCtx.fillStyle =
      shade < 0.35
        ? 'rgba(72, 108, 43, 0.38)'
        : shade < 0.7
          ? 'rgba(46, 74, 30, 0.38)'
          : 'rgba(116, 134, 52, 0.25)';
    mCtx.beginPath();
    mCtx.arc(x, y, r, 0, Math.PI * 2);
    mCtx.fill();
  }
  const meadowMap = registerColor(mCan, 14, 14);

  // 2. Cobblestone Path Color & Bump
  const [cCan, cCtx] = makeCanvas(512, 512);
  const [cbCan, cbCtx] = makeCanvas(512, 512);
  cCtx.fillStyle = '#534535';
  cCtx.fillRect(0, 0, 512, 512);
  cbCtx.fillStyle = '#202020';
  cbCtx.fillRect(0, 0, 512, 512);

  // Mossy soil speckles in mortar
  for (let i = 0; i < 1200; i++) {
    cCtx.fillStyle = Math.random() > 0.5 ? 'rgba(69, 86, 44, 0.35)' : 'rgba(65, 52, 38, 0.45)';
    cCtx.fillRect(Math.random() * 512, Math.random() * 512, 4, 4);
  }

  const rows = 9;
  const cols = 7;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const offsetX = (r % 2) * 32;
      const cx = (c / cols) * 512 + offsetX + (Math.random() - 0.5) * 10;
      const cy = (r / rows) * 512 + (Math.random() - 0.5) * 8;
      const rx = 26 + Math.random() * 11;
      const ry = 19 + Math.random() * 8;
      const angle = (Math.random() - 0.5) * 0.4;

      const warmTone = Math.floor(145 + Math.random() * 48);
      const greenTone = Math.floor(warmTone * 0.87);
      const blueTone = Math.floor(warmTone * 0.72);

      const drawStone = (ox: number, oy: number) => {
        cCtx.save();
        cCtx.translate(cx + ox, cy + oy);
        cCtx.rotate(angle);
        const grad = cCtx.createRadialGradient(-4, -4, 3, 0, 0, rx);
        grad.addColorStop(0, `rgb(${warmTone + 22}, ${greenTone + 18}, ${blueTone + 12})`);
        grad.addColorStop(0.75, `rgb(${warmTone}, ${greenTone}, ${blueTone})`);
        grad.addColorStop(1, `rgb(${warmTone - 34}, ${greenTone - 32}, ${blueTone - 28})`);
        cCtx.fillStyle = grad;
        cCtx.beginPath();
        cCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        cCtx.fill();
        cCtx.restore();

        cbCtx.save();
        cbCtx.translate(cx + ox, cy + oy);
        cbCtx.rotate(angle);
        const bGrad = cbCtx.createRadialGradient(0, 0, 2, 0, 0, rx);
        bGrad.addColorStop(0, '#f0f0f0');
        bGrad.addColorStop(0.75, '#b8b8b8');
        bGrad.addColorStop(1, '#303030');
        cbCtx.fillStyle = bGrad;
        cbCtx.beginPath();
        cbCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        cbCtx.fill();
        cbCtx.restore();
      };

      drawStone(0, 0);
      if (cx > 460) drawStone(-512, 0);
      if (cx < 52) drawStone(512, 0);
      if (cy > 460) drawStone(0, -512);
      if (cy < 52) drawStone(0, 512);
    }
  }
  const cobbleMap = registerColor(cCan, 2, 16);
  const cobbleBump = registerData(cbCan, 2, 16);

  // 3. Sunflower Fibonacci Seed Disc Texture
  const [sCan, sCtx] = makeCanvas(512, 512);
  const sGrad = sCtx.createRadialGradient(256, 256, 15, 256, 256, 256);
  sGrad.addColorStop(0, '#2b190d');
  sGrad.addColorStop(0.45, '#3b2210');
  sGrad.addColorStop(0.76, '#5c3615');
  sGrad.addColorStop(0.91, '#a96b16');
  sGrad.addColorStop(1, '#6f4214');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 512, 512);

  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < 1100; i++) {
    const r = Math.sqrt(i / 1100) * 244;
    const theta = i * goldenAngle;
    const x = 256 + Math.cos(theta) * r;
    const y = 256 + Math.sin(theta) * r;
    const normR = r / 244;
    const dotSize = 2.2 + normR * 3.8;
    if (normR > 0.78) {
      sCtx.fillStyle = normR > 0.9 ? '#ffcf3f' : '#d68b18';
    } else if (normR > 0.64) {
      sCtx.fillStyle = i % 2 === 0 ? '#915514' : '#6c3b0e';
    } else {
      sCtx.fillStyle = i % 3 === 0 ? '#4d2c12' : '#231309';
    }
    sCtx.beginPath();
    sCtx.arc(x, y, dotSize, 0, Math.PI * 2);
    sCtx.fill();
  }
  const sunflowerDiscMap = registerColor(sCan, 1, 1);

  // 4. Cottage Stucco Stone Plaster
  const [stCan, stCtx] = makeCanvas(512, 512);
  stCtx.fillStyle = '#e7dac5';
  stCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4000; i++) {
    const v = 205 + Math.floor(Math.random() * 35);
    stCtx.fillStyle = `rgba(${v}, ${v - 14}, ${v - 34}, 0.35)`;
    stCtx.fillRect(Math.random() * 512, Math.random() * 512, 4 + Math.random() * 8, 4 + Math.random() * 8);
  }
  const stuccoMap = registerColor(stCan, 2, 2);

  // 5. Timber Wood Planks (Cottage Beams, Door, Gate)
  const [wCan, wCtx] = makeCanvas(512, 512);
  wCtx.fillStyle = '#6c4c33';
  wCtx.fillRect(0, 0, 512, 512);
  for (let p = 0; p < 8; p++) {
    const y = p * 64;
    wCtx.fillStyle = p % 2 === 0 ? '#694a31' : '#745338';
    wCtx.fillRect(0, y, 512, 62);
    wCtx.fillStyle = '#47301e';
    wCtx.fillRect(0, y + 62, 512, 2);
    for (let g = 0; g < 60; g++) {
      wCtx.fillStyle = 'rgba(42, 26, 14, 0.22)';
      wCtx.fillRect(Math.random() * 512, y + Math.random() * 60, 40 + Math.random() * 90, 1.5);
    }
  }
  const woodMap = registerColor(wCan, 2, 2);

  // 6. Cottage Slate/Terracotta Roof Shingles
  const [rCan, rCtx] = makeCanvas(512, 512);
  rCtx.fillStyle = '#5c463b';
  rCtx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 14; row++) {
    const y = row * (512 / 14);
    for (let col = 0; col < 10; col++) {
      const x = col * (512 / 10) + (row % 2) * 24;
      const tone = 72 + Math.floor(Math.random() * 34);
      rCtx.fillStyle = `rgb(${tone + 18}, ${tone}, ${tone - 10})`;
      rCtx.fillRect(x, y, 48, 34);
      rCtx.strokeStyle = 'rgba(30, 20, 15, 0.55)';
      rCtx.strokeRect(x, y, 48, 34);
    }
  }
  const roofMap = registerColor(rCan, 3, 3);

  // 7. Boxwood Hedge Leaf Texture
  const [hCan, hCtx] = makeCanvas(512, 512);
  hCtx.fillStyle = '#2d4b21';
  hCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const pick = Math.random();
    hCtx.fillStyle =
      pick < 0.33 ? '#3b6129' : pick < 0.66 ? '#537b31' : '#243d1a';
    hCtx.beginPath();
    hCtx.ellipse(x, y, 4 + Math.random() * 4, 2.5 + Math.random() * 3, Math.random() * Math.PI, 0, Math.PI * 2);
    hCtx.fill();
  }
  const hedgeMap = registerColor(hCan, 4, 2);

  // 8. Soft Glowing Firefly / Pollen Bokeh Sprite
  const [gCan, gCtx] = makeCanvas(128, 128);
  const gGrad = gCtx.createRadialGradient(64, 64, 2, 64, 64, 62);
  gGrad.addColorStop(0, 'rgba(255, 250, 220, 1)');
  gGrad.addColorStop(0.28, 'rgba(255, 220, 130, 0.85)');
  gGrad.addColorStop(0.65, 'rgba(255, 180, 90, 0.25)');
  gGrad.addColorStop(1, 'rgba(255, 180, 90, 0)');
  gCtx.fillStyle = gGrad;
  gCtx.fillRect(0, 0, 128, 128);
  const glowSpriteMap = registerColor(gCan, 1, 1);

  // 9. Soft Floating Petal Sprite
  const [pCan, pCtx] = makeCanvas(128, 128);
  pCtx.save();
  pCtx.translate(64, 64);
  const pGrad = pCtx.createRadialGradient(-6, -8, 4, 0, 0, 52);
  pGrad.addColorStop(0, 'rgba(255, 235, 240, 1)');
  pGrad.addColorStop(0.7, 'rgba(255, 185, 200, 0.92)');
  pGrad.addColorStop(1, 'rgba(244, 140, 165, 0)');
  pCtx.fillStyle = pGrad;
  pCtx.beginPath();
  pCtx.moveTo(0, -44);
  pCtx.bezierCurveTo(38, -28, 36, 26, 0, 44);
  pCtx.bezierCurveTo(-36, 26, -38, -28, 0, -44);
  pCtx.fill();
  pCtx.restore();
  const petalSpriteMap = registerColor(pCan, 1, 1);

  // 10. Furrowed Oak/Ash Tree Bark Color & Bump Maps
  const [bkCan, bkCtx] = makeCanvas(512, 512);
  const [bkbCan, bkbCtx] = makeCanvas(512, 512);
  bkCtx.fillStyle = '#4c3828';
  bkCtx.fillRect(0, 0, 512, 512);
  bkbCtx.fillStyle = '#707070';
  bkbCtx.fillRect(0, 0, 512, 512);

  // Vertical bark ridges & dark fissures (seamless wrapping along X)
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const w = 3 + Math.random() * 10;
    const h = 45 + Math.random() * 140;
    const isRidge = Math.random() > 0.42;

    const drawBarkStroke = (ox: number, oy: number) => {
      if (isRidge) {
        const tone = 76 + Math.floor(Math.random() * 34);
        bkCtx.fillStyle = `rgba(${tone + 14}, ${tone - 6}, ${tone - 22}, 0.55)`;
        bkbCtx.fillStyle = 'rgba(215, 215, 215, 0.45)';
      } else {
        bkCtx.fillStyle = 'rgba(32, 21, 14, 0.72)';
        bkbCtx.fillStyle = 'rgba(28, 28, 28, 0.65)';
      }
      bkCtx.beginPath();
      bkCtx.ellipse(x + ox, y + oy, w * 0.5, h * 0.5, (Math.random() - 0.5) * 0.08, 0, Math.PI * 2);
      bkCtx.fill();

      bkbCtx.beginPath();
      bkbCtx.ellipse(x + ox, y + oy, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
      bkbCtx.fill();
    };

    drawBarkStroke(0, 0);
    if (y + h > 512) drawBarkStroke(0, -512);
    if (y - h < 0) drawBarkStroke(0, 512);
    if (x + w > 512) drawBarkStroke(-512, 0);
    if (x - w < 0) drawBarkStroke(512, 0);
  }
  // Subtle mossy/lichen flecks on sunlit bark
  for (let i = 0; i < 260; i++) {
    bkCtx.fillStyle = Math.random() > 0.5 ? 'rgba(92, 114, 58, 0.24)' : 'rgba(138, 134, 108, 0.2)';
    bkCtx.beginPath();
    bkCtx.arc(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 6, 0, Math.PI * 2);
    bkCtx.fill();
  }
  const barkMap = registerColor(bkCan, 2, 4);
  const barkBump = registerData(bkbCan, 2, 4);

  // Helper to paint an organic botanical leaf with midrib and soft edge shading
  const drawBotanicalLeaf = (
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    len: number,
    wid: number,
    angle: number,
    fillA: string,
    fillB: string,
    veinColor: string,
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    const grad = ctx.createLinearGradient(0, 0, 0, -len);
    grad.addColorStop(0, fillA);
    grad.addColorStop(1, fillB);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(wid, -len * 0.28, wid * 0.85, -len * 0.78, 0, -len);
    ctx.bezierCurveTo(-wid * 0.85, -len * 0.78, -wid, -len * 0.28, 0, 0);
    ctx.fill();

    ctx.strokeStyle = veinColor;
    ctx.lineWidth = Math.max(1.2, wid * 0.08);
    ctx.beginPath();
    ctx.moveTo(0, -len * 0.06);
    ctx.lineTo(0, -len * 0.88);
    ctx.stroke();
    ctx.restore();
  };

  // 11. Compound Botanical Tree Leaf Spray (Transparent RGBA Card Texture)
  const [lcCan, lcCtx] = makeCanvas(512, 512);
  lcCtx.clearRect(0, 0, 512, 512);
  // Subtle woody twig stems radiating from center-bottom
  lcCtx.strokeStyle = '#533c26';
  lcCtx.lineWidth = 6;
  lcCtx.lineCap = 'round';
  const twigAngles = [-0.85, -0.4, 0, 0.42, 0.88];
  twigAngles.forEach((ang, idx) => {
    const startX = 256;
    const startY = 390;
    const reach = 140 + (idx % 2) * 35;
    lcCtx.beginPath();
    lcCtx.moveTo(startX, startY);
    lcCtx.quadraticCurveTo(
      startX + Math.sin(ang) * reach * 0.5,
      startY - Math.cos(ang) * reach * 0.55,
      startX + Math.sin(ang) * reach,
      startY - Math.cos(ang) * reach,
    );
    lcCtx.stroke();
  });

  // Back shadow leaves + mid leaves + sunlit golden-tipped outer leaves
  const leafColors: [string, string][] = [
    ['#2c4e20', '#406a29'],
    ['#365d25', '#528031'],
    ['#436d2b', '#6d9b3b'],
    ['#4e7a2f', '#89b044'],
    ['#598434', '#9ec04e'],
  ];
  for (let i = 0; i < 44; i++) {
    const ring = i < 16 ? 0.45 : i < 32 ? 0.78 : 1.05;
    const theta = (i / 44) * Math.PI * 2 + (i % 3) * 0.37;
    const dist = (42 + (i * 19) % 105) * ring;
    const lx = 256 + Math.cos(theta) * dist;
    const ly = 256 + Math.sin(theta) * dist * 0.92;
    const ang = theta + Math.PI * 0.5 + ((i % 5) - 2) * 0.22;
    const len = 54 + (i % 4) * 14;
    const wid = 24 + (i % 3) * 7;
    const [cA, cB] = leafColors[i % leafColors.length];
    drawBotanicalLeaf(lcCtx, lx, ly, len, wid, ang, cA, cB, 'rgba(180, 210, 110, 0.32)');
  }
  const leafClusterMap = registerColor(lcCan, 1, 1);
  leafClusterMap.wrapS = THREE.ClampToEdgeWrapping;
  leafClusterMap.wrapT = THREE.ClampToEdgeWrapping;

  // 12. Flowering Cherry / Apple Blossom Leaf Spray (Blush Petals + Fresh Leaves)
  const [bcCan, bcCtx] = makeCanvas(512, 512);
  bcCtx.clearRect(0, 0, 512, 512);
  for (let i = 0; i < 28; i++) {
    const theta = (i / 28) * Math.PI * 2 + (i % 2) * 0.3;
    const dist = 48 + ((i * 23) % 125);
    const lx = 256 + Math.cos(theta) * dist;
    const ly = 256 + Math.sin(theta) * dist * 0.9;
    drawBotanicalLeaf(bcCtx, lx, ly, 58, 26, theta + Math.PI * 0.5, '#3b6428', '#68983b', 'rgba(195, 225, 130, 0.35)');
  }
  for (let b = 0; b < 22; b++) {
    const theta = (b / 22) * Math.PI * 2 + 0.21;
    const dist = 28 + ((b * 31) % 145);
    const bx = 256 + Math.cos(theta) * dist;
    const by = 256 + Math.sin(theta) * dist * 0.88;
    const petalR = 13 + (b % 3) * 3;
    bcCtx.save();
    bcCtx.translate(bx, by);
    bcCtx.rotate(b * 0.6);
    for (let p = 0; p < 5; p++) {
      bcCtx.save();
      bcCtx.rotate((p / 5) * Math.PI * 2);
      const bGrad = bcCtx.createRadialGradient(0, -petalR * 0.4, 2, 0, -petalR * 0.7, petalR);
      bGrad.addColorStop(0, '#ffd4e0');
      bGrad.addColorStop(0.65, '#ffeef3');
      bGrad.addColorStop(1, '#ffffff');
      bcCtx.fillStyle = bGrad;
      bcCtx.beginPath();
      bcCtx.ellipse(0, -petalR * 0.72, petalR * 0.52, petalR * 0.75, 0, 0, Math.PI * 2);
      bcCtx.fill();
      bcCtx.restore();
    }
    bcCtx.fillStyle = '#f2b749';
    bcCtx.beginPath();
    bcCtx.arc(0, 0, 4.2, 0, Math.PI * 2);
    bcCtx.fill();
    bcCtx.restore();
  }
  const blossomClusterMap = registerColor(bcCan, 1, 1);
  blossomClusterMap.wrapS = THREE.ClampToEdgeWrapping;
  blossomClusterMap.wrapT = THREE.ClampToEdgeWrapping;

  // 13. Single Falling Tree Leaf Card (Alpha-cutout drifting leaves)
  const [slCan, slCtx] = makeCanvas(128, 128);
  slCtx.clearRect(0, 0, 128, 128);
  drawBotanicalLeaf(slCtx, 64, 114, 96, 42, 0, '#9cb842', '#e0b34a', 'rgba(255, 235, 160, 0.45)');
  const singleLeafMap = registerColor(slCan, 1, 1);
  singleLeafMap.wrapS = THREE.ClampToEdgeWrapping;
  singleLeafMap.wrapT = THREE.ClampToEdgeWrapping;

  // 14. Botanical Petal Micro-Vein Bump Map (gives crisp delicate veins to all flowers)
  const [pvCan, pvCtx] = makeCanvas(256, 256);
  pvCtx.fillStyle = '#909090';
  pvCtx.fillRect(0, 0, 256, 256);
  for (let v = 0; v < 28; v++) {
    const t = (v / 27) * 2 - 1; // -1..1 spread
    pvCtx.strokeStyle = v % 3 === 0 ? 'rgba(225, 225, 225, 0.55)' : 'rgba(180, 180, 180, 0.38)';
    pvCtx.lineWidth = v % 4 === 0 ? 2.1 : 1.1;
    pvCtx.beginPath();
    pvCtx.moveTo(128 + t * 18, 256);
    pvCtx.bezierCurveTo(
      128 + t * 55,
      180,
      128 + t * 98,
      90,
      128 + t * 118,
      0,
    );
    pvCtx.stroke();
  }
  const petalVeinMap = registerData(pvCan, 1, 1);

  // 15. Botanical Leaf Midrib & Pinnate Veins Map
  const [lvCan, lvCtx] = makeCanvas(256, 256);
  const lvGrad = lvCtx.createLinearGradient(0, 256, 0, 0);
  lvGrad.addColorStop(0, '#365e22');
  lvGrad.addColorStop(0.55, '#4b7e2f');
  lvGrad.addColorStop(1, '#689d3e');
  lvCtx.fillStyle = lvGrad;
  lvCtx.fillRect(0, 0, 256, 256);
  lvCtx.strokeStyle = 'rgba(166, 206, 98, 0.6)';
  lvCtx.lineWidth = 4;
  lvCtx.beginPath();
  lvCtx.moveTo(128, 256);
  lvCtx.lineTo(128, 12);
  lvCtx.stroke();
  lvCtx.lineWidth = 2;
  for (let r = 1; r <= 7; r++) {
    const yBase = 240 - r * 28;
    [-1, 1].forEach((side) => {
      lvCtx.beginPath();
      lvCtx.moveTo(128, yBase);
      lvCtx.quadraticCurveTo(128 + side * 46, yBase - 14, 128 + side * 102, yBase - 38);
      lvCtx.stroke();
    });
  }
  const leafVeinMap = registerColor(lvCan, 1, 1);

  // 16. Detailed Lunar Surface Texture (for a realistic glowing night Moon)
  const [mnCan, mnCtx] = makeCanvas(512, 512);
  const mnGrad = mnCtx.createRadialGradient(210, 200, 30, 256, 256, 256);
  mnGrad.addColorStop(0, '#fcfaf4');
  mnGrad.addColorStop(0.55, '#ebe6da');
  mnGrad.addColorStop(0.88, '#cbc8c0');
  mnGrad.addColorStop(1, '#9ea4b2');
  mnCtx.fillStyle = mnGrad;
  mnCtx.fillRect(0, 0, 512, 512);

  // Lunar maria (soft dark basalt plains)
  const maria: [number, number, number, number, number][] = [
    [195, 185, 92, 68, -0.3],
    [305, 165, 76, 54, 0.25],
    [255, 290, 110, 62, 0.15],
    [155, 285, 62, 48, 0.45],
    [350, 275, 58, 44, -0.4],
  ];
  maria.forEach(([mx, my, rx, ry, rot]) => {
    mnCtx.save();
    mnCtx.translate(mx, my);
    mnCtx.rotate(rot);
    const mG = mnCtx.createRadialGradient(0, 0, 8, 0, 0, rx);
    mG.addColorStop(0, 'rgba(130, 136, 150, 0.42)');
    mG.addColorStop(0.7, 'rgba(148, 152, 164, 0.22)');
    mG.addColorStop(1, 'rgba(148, 152, 164, 0)');
    mnCtx.fillStyle = mG;
    mnCtx.beginPath();
    mnCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    mnCtx.fill();
    mnCtx.restore();
  });
  // Soft lunar craters with sunlit rim highlights
  for (let c = 0; c < 48; c++) {
    const cx = 70 + ((c * 97) % 372);
    const cy = 70 + ((c * 149) % 372);
    const cr = 6 + (c % 5) * 5;
    mnCtx.fillStyle = 'rgba(120, 126, 140, 0.22)';
    mnCtx.beginPath();
    mnCtx.arc(cx, cy, cr, 0, Math.PI * 2);
    mnCtx.fill();
    mnCtx.strokeStyle = 'rgba(255, 255, 250, 0.35)';
    mnCtx.lineWidth = 1.6;
    mnCtx.beginPath();
    mnCtx.arc(cx - 1.5, cy - 1.5, cr * 0.92, Math.PI * 0.85, Math.PI * 1.85);
    mnCtx.stroke();
  }
  const moonMap = registerColor(mnCan, 1, 1);

  // 17. Radiant Solar / Lunar Corona Halo Sprite
  const [shCan, shCtx] = makeCanvas(256, 256);
  const shGrad = shCtx.createRadialGradient(128, 128, 4, 128, 128, 126);
  shGrad.addColorStop(0, 'rgba(255, 254, 242, 1)');
  shGrad.addColorStop(0.18, 'rgba(255, 236, 178, 0.82)');
  shGrad.addColorStop(0.45, 'rgba(255, 198, 110, 0.28)');
  shGrad.addColorStop(0.75, 'rgba(255, 170, 90, 0.08)');
  shGrad.addColorStop(1, 'rgba(255, 160, 80, 0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 256, 256);
  const sunHaloMap = registerColor(shCan, 1, 1);
  sunHaloMap.wrapS = THREE.ClampToEdgeWrapping;
  sunHaloMap.wrapT = THREE.ClampToEdgeWrapping;

  // 18. Jewel-Toned Swallowtail & Monarch Butterfly Wing Textures (4 Species)
  const butterflyPalettes: { inner: string; mid: string; outer: string; accent: string }[] = [
    // Monarch Amber
    { inner: '#ff9d2e', mid: '#ff6e1a', outer: '#22150f', accent: '#fff4d6' },
    // Morpho Sapphire
    { inner: '#9be7ff', mid: '#2f8eff', outer: '#141f42', accent: '#e8f9ff' },
    // Rose Swallowtail
    { inner: '#ffd1e3', mid: '#f26a9b', outer: '#321423', accent: '#fff5fa' },
    // Golden Emerald Swallowtail
    { inner: '#fff380', mid: '#f5b828', outer: '#1f2b1c', accent: '#7effd4' },
  ];

  const butterflyWingMaps = butterflyPalettes.map((pal) => {
    const [bwCan, bwCtx] = makeCanvas(256, 256);
    bwCtx.clearRect(0, 0, 256, 256);

    // Draw right-side wing pair anchored at x = 8 (body spine) extending toward x = 244
    const drawWingSilhouette = () => {
      bwCtx.beginPath();
      // Upper forewing sweep
      bwCtx.moveTo(8, 108);
      bwCtx.bezierCurveTo(60, 28, 185, 8, 240, 44);
      bwCtx.bezierCurveTo(252, 74, 210, 128, 148, 134);
      // Lower swallowtail hindwing sweep
      bwCtx.bezierCurveTo(208, 152, 212, 206, 156, 224);
      bwCtx.bezierCurveTo(148, 246, 136, 250, 126, 226);
      bwCtx.bezierCurveTo(86, 232, 32, 198, 8, 150);
      bwCtx.closePath();
    };

    // Dark velvet outer wing border
    drawWingSilhouette();
    bwCtx.fillStyle = pal.outer;
    bwCtx.fill();

    // Luminous inner iridescent gradient fill clipped inside wing
    bwCtx.save();
    drawWingSilhouette();
    bwCtx.clip();

    const wGrad = bwCtx.createRadialGradient(22, 125, 10, 120, 125, 185);
    wGrad.addColorStop(0, pal.inner);
    wGrad.addColorStop(0.62, pal.mid);
    wGrad.addColorStop(0.86, pal.outer);
    wGrad.addColorStop(1, pal.outer);
    bwCtx.fillStyle = wGrad;
    bwCtx.fillRect(0, 0, 256, 256);

    // Filigree botanical wing veins radiating from thorax hinge
    bwCtx.strokeStyle = 'rgba(24, 15, 12, 0.85)';
    bwCtx.lineWidth = 4.2;
    bwCtx.lineCap = 'round';
    const foreVeins: [number, number][] = [
      [212, 52],
      [226, 76],
      [204, 102],
      [172, 120],
    ];
    foreVeins.forEach(([vx, vy]) => {
      bwCtx.beginPath();
      bwCtx.moveTo(10, 114);
      bwCtx.quadraticCurveTo(95, 76, vx, vy);
      bwCtx.stroke();
    });

    const hindVeins: [number, number][] = [
      [182, 168],
      [168, 196],
      [134, 214],
      [88, 206],
    ];
    hindVeins.forEach(([vx, vy]) => {
      bwCtx.beginPath();
      bwCtx.moveTo(10, 136);
      bwCtx.quadraticCurveTo(82, 166, vx, vy);
      bwCtx.stroke();
    });

    // Jewel eye-spots & pearl margin dots along outer edge
    const spots: [number, number, number][] = [
      [216, 48, 6],
      [224, 72, 5.5],
      [210, 96, 5],
      [182, 166, 6.5],
      [168, 196, 6],
      [136, 212, 5],
      [96, 206, 4.5],
    ];
    spots.forEach(([sx, sy, sr]) => {
      bwCtx.fillStyle = pal.accent;
      bwCtx.beginPath();
      bwCtx.arc(sx, sy, sr, 0, Math.PI * 2);
      bwCtx.fill();
    });
    bwCtx.restore();

    const tex = registerColor(bwCan, 1, 1);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  });

  return {
    meadowMap,
    cobbleMap,
    cobbleBump,
    sunflowerDiscMap,
    stuccoMap,
    woodMap,
    roofMap,
    hedgeMap,
    barkMap,
    barkBump,
    leafClusterMap,
    blossomClusterMap,
    singleLeafMap,
    petalVeinMap,
    leafVeinMap,
    moonMap,
    sunHaloMap,
    butterflyWingMaps,
    glowSpriteMap,
    petalSpriteMap,
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}
