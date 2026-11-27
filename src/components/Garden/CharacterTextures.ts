import * as THREE from 'three';
import { CharacterGender } from '../../types/garden';

export interface CharacterTextureBundle {
  skinAlbedo: THREE.CanvasTexture;
  skinRoughness: THREE.CanvasTexture;
  eyeAlbedo: THREE.CanvasTexture;
  hairCardAlbedo: THREE.CanvasTexture;
  hairCardAlpha: THREE.CanvasTexture;
  outfitAlbedo: THREE.CanvasTexture;
  outfitBump: THREE.CanvasTexture;
  pantsOrSashAlbedo: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates crisp anime-styled 1024x1024 skin & cheek blush textures,
 * jewel-like multi-tone anime iris textures with starlight catchlights,
 * silky multi-strand anime hair cards, and romantic storybook outfit maps.
 */
export function createCharacterTextures(gender: CharacterGender): CharacterTextureBundle {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const isMale = gender === 'male';

  // 1. 1024x1024 Luminous Anime Skin & Delicate Facial Shading
  const skinCanvas = document.createElement('canvas');
  skinCanvas.width = 1024;
  skinCanvas.height = 1024;
  const sCtx = skinCanvas.getContext('2d')!;

  const baseHex = isMale ? '#f5cdb4' : '#ffe0ce';
  const warmMidHex = isMale ? '#ecc0a4' : '#fad0bc';
  const shadowHex = isMale ? '#daa489' : '#eab6a0';

  sCtx.fillStyle = baseHex;
  sCtx.fillRect(0, 0, 1024, 1024);

  // Soft anime ambient subsurface gradient across head
  const faceGlow = sCtx.createRadialGradient(512, 495, 50, 512, 512, 460);
  faceGlow.addColorStop(0, baseHex);
  faceGlow.addColorStop(0.68, warmMidHex);
  faceGlow.addColorStop(1, shadowHex);
  sCtx.fillStyle = faceGlow;
  sCtx.fillRect(0, 0, 1024, 1024);

  // Soft anime cheek blush + subtle diagonal blush hatch accents
  const cheekAlpha = isMale ? 0.2 : 0.36;
  [372, 652].forEach((cx) => {
    const cg = sCtx.createRadialGradient(cx, 566, 6, cx, 566, 86);
    cg.addColorStop(0, `rgba(244, 118, 128, ${cheekAlpha})`);
    cg.addColorStop(0.6, `rgba(244, 134, 140, ${cheekAlpha * 0.45})`);
    cg.addColorStop(1, 'rgba(244, 134, 140, 0)');
    sCtx.fillStyle = cg;
    sCtx.beginPath();
    sCtx.arc(cx, 566, 86, 0, Math.PI * 2);
    sCtx.fill();

    // Delicate anime oblique blush highlights
    if (!isMale) {
      sCtx.strokeStyle = 'rgba(255, 224, 228, 0.45)';
      sCtx.lineWidth = 3;
      sCtx.lineCap = 'round';
      for (let b = -1; b <= 1; b++) {
        sCtx.beginPath();
        sCtx.moveTo(cx + b * 16 - 5, 576);
        sCtx.lineTo(cx + b * 16 + 7, 558);
        sCtx.stroke();
      }
    }
  });

  // Cute anime nose-tip peach tint
  const noseGlow = sCtx.createRadialGradient(512, 562, 2, 512, 562, 26);
  noseGlow.addColorStop(0, isMale ? 'rgba(225, 135, 115, 0.22)' : 'rgba(245, 142, 136, 0.28)');
  noseGlow.addColorStop(1, 'rgba(245, 142, 136, 0)');
  sCtx.fillStyle = noseGlow;
  sCtx.beginPath();
  sCtx.arc(512, 562, 26, 0, Math.PI * 2);
  sCtx.fill();

  // Gentle anime chin/jaw soft warm shadow
  const jawShade = sCtx.createLinearGradient(0, 695, 0, 910);
  jawShade.addColorStop(0, 'rgba(180, 115, 95, 0)');
  jawShade.addColorStop(1, 'rgba(175, 108, 92, 0.2)');
  sCtx.fillStyle = jawShade;
  sCtx.fillRect(200, 695, 624, 215);

  // Expressive soft smiling anime mouth & subtle lip tint (aligned with sculpted mouth ny = -0.425 -> y=652)
  sCtx.save();
  if (!isMale) {
    const lipGrad = sCtx.createLinearGradient(0, 636, 0, 672);
    lipGrad.addColorStop(0, 'rgba(235, 122, 128, 0.72)');
    lipGrad.addColorStop(0.5, 'rgba(218, 98, 108, 0.78)');
    lipGrad.addColorStop(1, 'rgba(240, 142, 145, 0.65)');
    sCtx.fillStyle = lipGrad;
    sCtx.beginPath();
    sCtx.moveTo(476, 652);
    sCtx.quadraticCurveTo(496, 640, 512, 646);
    sCtx.quadraticCurveTo(528, 640, 548, 652);
    sCtx.quadraticCurveTo(530, 670, 512, 670);
    sCtx.quadraticCurveTo(494, 670, 476, 652);
    sCtx.fill();

    // Soft glossy lower-lip anime shine dot
    sCtx.fillStyle = 'rgba(255, 240, 242, 0.55)';
    sCtx.beginPath();
    sCtx.ellipse(512, 662, 10, 3.5, 0, 0, Math.PI * 2);
    sCtx.fill();
  } else {
    const lipGrad = sCtx.createLinearGradient(0, 642, 0, 668);
    lipGrad.addColorStop(0, 'rgba(205, 126, 110, 0.5)');
    lipGrad.addColorStop(1, 'rgba(215, 140, 122, 0.42)');
    sCtx.fillStyle = lipGrad;
    sCtx.beginPath();
    sCtx.ellipse(512, 655, 34, 11, 0, 0, Math.PI * 2);
    sCtx.fill();
  }

  // Crisp gentle anime smile line
  sCtx.strokeStyle = isMale ? 'rgba(128, 68, 56, 0.72)' : 'rgba(148, 64, 68, 0.78)';
  sCtx.lineWidth = 3.0;
  sCtx.lineCap = 'round';
  sCtx.beginPath();
  sCtx.moveTo(474, 651);
  sCtx.quadraticCurveTo(512, 661, 550, 651);
  sCtx.stroke();
  sCtx.restore();

  const skinAlbedo = track(new THREE.CanvasTexture(skinCanvas));
  skinAlbedo.colorSpace = THREE.SRGBColorSpace;
  skinAlbedo.anisotropy = 4;

  // 2. Smooth Anime Skin Roughness Map
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 512;
  roughCanvas.height = 512;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#a4a4a4';
  rCtx.fillRect(0, 0, 512, 512);
  rCtx.fillStyle = '#707070';
  rCtx.beginPath();
  rCtx.ellipse(256, 326, 22, 8, 0, 0, Math.PI * 2);
  rCtx.fill();
  const skinRoughness = track(new THREE.CanvasTexture(roughCanvas));
  skinRoughness.colorSpace = THREE.NoColorSpace;

  // 3. 512x512 Signature Luminous Jewel-Like Anime Eyes (centered at 256, 256)
  const eyeCanvas = document.createElement('canvas');
  eyeCanvas.width = 512;
  eyeCanvas.height = 512;
  const eCtx = eyeCanvas.getContext('2d')!;

  // Clean luminous sclera + soft upper-lid anime cast shadow
  eCtx.fillStyle = '#fcfaf7';
  eCtx.fillRect(0, 0, 512, 512);
  const topScleraShadow = eCtx.createLinearGradient(0, 120, 0, 235);
  topScleraShadow.addColorStop(0, 'rgba(155, 148, 192, 0.48)');
  topScleraShadow.addColorStop(1, 'rgba(155, 148, 192, 0)');
  eCtx.fillStyle = topScleraShadow;
  eCtx.fillRect(0, 0, 512, 240);

  // Larger expressive anime oval iris
  const irisRx = 104;
  const irisRy = 122;
  eCtx.save();
  eCtx.beginPath();
  eCtx.ellipse(256, 256, irisRx, irisRy, 0, 0, Math.PI * 2);
  eCtx.clip();

  // Vertical multi-stop anime iris gradient (deep upper shade -> glowing lower jewel color)
  const irisVert = eCtx.createLinearGradient(0, 256 - irisRy, 0, 256 + irisRy);
  if (isMale) {
    irisVert.addColorStop(0, '#1e2742');
    irisVert.addColorStop(0.35, '#3b527a');
    irisVert.addColorStop(0.7, '#7592ba');
    irisVert.addColorStop(1, '#bfe0ff');
  } else {
    irisVert.addColorStop(0, '#2a1830');
    irisVert.addColorStop(0.35, '#6a385c');
    irisVert.addColorStop(0.7, '#c46f8c');
    irisVert.addColorStop(1, '#ffd4c4');
  }
  eCtx.fillStyle = irisVert;
  eCtx.fillRect(140, 120, 232, 272);

  // Luminous lower crescent bounce glow inside anime iris
  const bounceGlow = eCtx.createRadialGradient(256, 326, 8, 256, 320, 88);
  bounceGlow.addColorStop(0, isMale ? 'rgba(180, 235, 255, 0.92)' : 'rgba(255, 224, 185, 0.92)');
  bounceGlow.addColorStop(0.65, isMale ? 'rgba(120, 185, 245, 0.4)' : 'rgba(255, 165, 175, 0.45)');
  bounceGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  eCtx.fillStyle = bounceGlow;
  eCtx.beginPath();
  eCtx.arc(256, 320, 88, 0, Math.PI * 2);
  eCtx.fill();

  // Delicate radial jewel iris lines
  eCtx.save();
  eCtx.translate(256, 256);
  for (let a = 0; a < 48; a++) {
    const ang = (a / 48) * Math.PI * 2;
    eCtx.strokeStyle = a % 2 === 0 ? 'rgba(255, 245, 235, 0.22)' : 'rgba(25, 15, 35, 0.24)';
    eCtx.lineWidth = 2.2;
    eCtx.beginPath();
    eCtx.moveTo(Math.cos(ang) * 42, Math.sin(ang) * 48);
    eCtx.lineTo(Math.cos(ang) * 98, Math.sin(ang) * 116);
    eCtx.stroke();
  }
  eCtx.restore();

  // Deep anime pupil
  eCtx.fillStyle = isMale ? '#131628' : '#1b0f1e';
  eCtx.beginPath();
  eCtx.ellipse(256, 254, 44, 52, 0, 0, Math.PI * 2);
  eCtx.fill();

  // Upper eyelid shadow falling cleanly across top of iris
  const irisShadow = eCtx.createLinearGradient(0, 134, 0, 224);
  irisShadow.addColorStop(0, 'rgba(18, 12, 28, 0.72)');
  irisShadow.addColorStop(1, 'rgba(18, 12, 28, 0)');
  eCtx.fillStyle = irisShadow;
  eCtx.fillRect(140, 120, 232, 115);

  eCtx.restore();

  // Crisp dark anime limbal ring border
  eCtx.strokeStyle = isMale ? '#182038' : '#261428';
  eCtx.lineWidth = 8;
  eCtx.beginPath();
  eCtx.ellipse(256, 256, irisRx - 2, irisRy - 2, 0, 0, Math.PI * 2);
  eCtx.stroke();

  // Twin crisp anime starlight catchlights (big upper-left + sparkly lower-right)
  eCtx.fillStyle = 'rgba(255, 255, 255, 0.98)';
  eCtx.beginPath();
  eCtx.ellipse(216, 212, 22, 26, -0.25, 0, Math.PI * 2);
  eCtx.fill();

  eCtx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  eCtx.beginPath();
  eCtx.arc(294, 294, 11, 0, Math.PI * 2);
  eCtx.fill();

  eCtx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  eCtx.beginPath();
  eCtx.arc(282, 206, 6, 0, Math.PI * 2);
  eCtx.fill();

  const eyeAlbedo = track(new THREE.CanvasTexture(eyeCanvas));
  eyeAlbedo.colorSpace = THREE.SRGBColorSpace;

  // 4. 512x512 Silky Anime Hair Cards with Angel-Ring Sheen & Tapered Tips
  const hairCanvas = document.createElement('canvas');
  hairCanvas.width = 512;
  hairCanvas.height = 512;
  const hCtx = hairCanvas.getContext('2d')!;

  const hairAlphaCanvas = document.createElement('canvas');
  hairAlphaCanvas.width = 512;
  hairAlphaCanvas.height = 512;
  const haCtx = hairAlphaCanvas.getContext('2d')!;

  hCtx.fillStyle = isMale ? '#4a3022' : '#241a24';
  hCtx.fillRect(0, 0, 512, 512);
  haCtx.fillStyle = '#000000';
  haCtx.fillRect(0, 0, 512, 512);

  for (let s = 0; s < 280; s++) {
    const t = s / 280;
    const xBase = 24 + t * 464;
    const sway = Math.sin(t * 15.2) * 14;
    const tipY = 440 + Math.sin(t * 25.4) * 60;

    const grad = hCtx.createLinearGradient(0, 0, 0, tipY);
    if (isMale) {
      grad.addColorStop(0, '#3a241a');
      grad.addColorStop(0.28, s % 3 === 0 ? '#85573d' : '#5e3c2b');
      grad.addColorStop(0.42, '#a37152'); // Glossy anime highlight band
      grad.addColorStop(0.65, '#4e3123');
      grad.addColorStop(1, '#3b2419');
    } else {
      grad.addColorStop(0, '#1c131d');
      grad.addColorStop(0.26, s % 4 === 0 ? '#5c4154' : '#352534');
      grad.addColorStop(0.4, '#7a596e'); // Glossy anime angel-ring highlight
      grad.addColorStop(0.65, '#2b1d2b');
      grad.addColorStop(1, '#463142');
    }

    hCtx.strokeStyle = grad;
    hCtx.lineWidth = 2.6 + (s % 3) * 1.1;
    hCtx.beginPath();
    hCtx.moveTo(xBase, 0);
    hCtx.bezierCurveTo(
      xBase + sway * 0.4,
      tipY * 0.35,
      xBase - sway * 0.5,
      tipY * 0.72,
      xBase + sway * 0.3,
      tipY,
    );
    hCtx.stroke();

    const edgeFade = 1 - Math.pow(Math.abs(t - 0.5) * 2, 2.2);
    const aGrad = haCtx.createLinearGradient(0, 0, 0, tipY);
    const peak = Math.round(255 * Math.min(1, 0.5 + edgeFade * 0.5));
    aGrad.addColorStop(0, `rgb(${peak},${peak},${peak})`);
    aGrad.addColorStop(0.75, `rgb(${peak},${peak},${peak})`);
    aGrad.addColorStop(1, 'rgb(0,0,0)');
    haCtx.strokeStyle = aGrad;
    haCtx.lineWidth = 3.5 + (s % 3) * 1.2;
    haCtx.beginPath();
    haCtx.moveTo(xBase, 0);
    haCtx.bezierCurveTo(
      xBase + sway * 0.4,
      tipY * 0.35,
      xBase - sway * 0.5,
      tipY * 0.72,
      xBase + sway * 0.3,
      tipY,
    );
    haCtx.stroke();
  }

  const hairCardAlbedo = track(new THREE.CanvasTexture(hairCanvas));
  hairCardAlbedo.colorSpace = THREE.SRGBColorSpace;
  const hairCardAlpha = track(new THREE.CanvasTexture(hairAlphaCanvas));
  hairCardAlpha.colorSpace = THREE.NoColorSpace;

  // 5. 1024x1024 Clean Anime Storybook Outfit Textures
  const outfitCanvas = document.createElement('canvas');
  outfitCanvas.width = 1024;
  outfitCanvas.height = 1024;
  const oCtx = outfitCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 4) {
    bCtx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
    bCtx.fillRect(0, y, 512, 1);
  }

  if (isMale) {
    // Crisp anime warm camel-amber tailored jacket
    const jGrad = oCtx.createLinearGradient(0, 0, 0, 1024);
    jGrad.addColorStop(0, '#966b4c');
    jGrad.addColorStop(0.6, '#845b3f');
    jGrad.addColorStop(1, '#6f4a32');
    oCtx.fillStyle = jGrad;
    oCtx.fillRect(0, 0, 1024, 1024);
  } else {
    // Luminous cream floral anime dress fabric (clean crisp cel-friendly botanical print)
    oCtx.fillStyle = '#fff7ec';
    oCtx.fillRect(0, 0, 1024, 1024);

    const drawFloralSpray = (fx: number, fy: number, sc: number, rot: number) => {
      oCtx.save();
      oCtx.translate(fx, fy);
      oCtx.rotate(rot);
      oCtx.scale(sc, sc);

      oCtx.fillStyle = '#8ab378';
      [
        [-22, 10, -0.5],
        [20, 14, 0.6],
        [4, -22, 0.2],
      ].forEach(([lx, ly, lr]) => {
        oCtx.save();
        oCtx.translate(lx, ly);
        oCtx.rotate(lr);
        oCtx.beginPath();
        oCtx.ellipse(0, 0, 14, 6, 0, 0, Math.PI * 2);
        oCtx.fill();
        oCtx.restore();
      });

      const petalColors = ['#ff8ea8', '#ffb3c4', '#f26d8d', '#ffd0dc'];
      for (let p = 0; p < 5; p++) {
        const ang = (p / 5) * Math.PI * 2;
        oCtx.fillStyle = petalColors[p % petalColors.length];
        oCtx.beginPath();
        oCtx.ellipse(
          Math.cos(ang) * 10,
          Math.sin(ang) * 10,
          10,
          7.5,
          ang,
          0,
          Math.PI * 2,
        );
        oCtx.fill();
      }
      oCtx.fillStyle = '#d44c6c';
      oCtx.beginPath();
      oCtx.arc(0, 0, 5.5, 0, Math.PI * 2);
      oCtx.fill();

      oCtx.fillStyle = '#ffd066';
      oCtx.beginPath();
      oCtx.arc(-26, -16, 4.5, 0, Math.PI * 2);
      oCtx.fill();

      oCtx.restore();
    };

    for (let row = 0; row < 9; row++) {
      for (let col = 0; col < 9; col++) {
        const jx = ((row * 137 + col * 211) % 60) - 30;
        const jy = ((row * 193 + col * 89) % 60) - 30;
        const fx = (col + 0.5) * (1024 / 9) + jx;
        const fy = (row + 0.5) * (1024 / 9) + jy;
        const sc = 0.75 + ((row + col) % 4) * 0.14;
        const rot = ((row * 3 + col) % 6) * 0.9;
        drawFloralSpray(fx, fy, sc, rot);
      }
    }
  }

  const outfitAlbedo = track(new THREE.CanvasTexture(outfitCanvas));
  outfitAlbedo.colorSpace = THREE.SRGBColorSpace;
  outfitAlbedo.wrapS = THREE.RepeatWrapping;
  outfitAlbedo.wrapT = THREE.RepeatWrapping;
  outfitAlbedo.repeat.set(isMale ? 1.5 : 1.5, isMale ? 1.5 : 1.5);
  outfitAlbedo.anisotropy = 4;

  const outfitBump = track(new THREE.CanvasTexture(bumpCanvas));
  outfitBump.colorSpace = THREE.NoColorSpace;
  outfitBump.wrapS = THREE.RepeatWrapping;
  outfitBump.wrapT = THREE.RepeatWrapping;
  outfitBump.repeat.set(4, 4);

  // 6. Male Navy Chinos / Female Rose-Pink Anime Sash & Shawl Texture
  const accentCanvas = document.createElement('canvas');
  accentCanvas.width = 512;
  accentCanvas.height = 512;
  const aCtx = accentCanvas.getContext('2d')!;
  if (isMale) {
    const pGrad = aCtx.createLinearGradient(0, 0, 0, 512);
    pGrad.addColorStop(0, '#36475e');
    pGrad.addColorStop(1, '#263244');
    aCtx.fillStyle = pGrad;
    aCtx.fillRect(0, 0, 512, 512);
  } else {
    const sg = aCtx.createLinearGradient(0, 0, 512, 512);
    sg.addColorStop(0, '#ff9fb8');
    sg.addColorStop(0.5, '#f2809c');
    sg.addColorStop(1, '#ffb5c8');
    aCtx.fillStyle = sg;
    aCtx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 160; i++) {
      const gx = (i * 157) % 512;
      const gy = (i * 263) % 512;
      aCtx.fillStyle = 'rgba(255, 236, 175, 0.35)';
      aCtx.beginPath();
      aCtx.arc(gx, gy, 1.8, 0, Math.PI * 2);
      aCtx.fill();
    }
  }

  const pantsOrSashAlbedo = track(new THREE.CanvasTexture(accentCanvas));
  pantsOrSashAlbedo.colorSpace = THREE.SRGBColorSpace;
  pantsOrSashAlbedo.wrapS = THREE.RepeatWrapping;
  pantsOrSashAlbedo.wrapT = THREE.RepeatWrapping;

  return {
    skinAlbedo,
    skinRoughness,
    eyeAlbedo,
    hairCardAlbedo,
    hairCardAlpha,
    outfitAlbedo,
    outfitBump,
    pantsOrSashAlbedo,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
