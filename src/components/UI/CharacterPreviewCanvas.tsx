import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildCharacterRig, updateCharacterAnimation } from '../Garden/CharacterModels';
import { CharacterGender } from '../../types/garden';

interface CharacterPreviewCanvasProps {
  selectedGender: CharacterGender;
  onSelectGender: (gender: CharacterGender) => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const CharacterPreviewCanvas: React.FC<CharacterPreviewCanvasProps> = ({
  selectedGender,
  onSelectGender,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const selectedRef = useRef<CharacterGender>(selectedGender);
  const onSelectRef = useRef(onSelectGender);

  selectedRef.current = selectedGender;
  onSelectRef.current = onSelectGender;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, alpha: true });
    } catch {
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.setSize(container.clientWidth || 520, container.clientHeight || 320);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      35,
      (container.clientWidth || 520) / (container.clientHeight || 320),
      0.1,
      50,
    );
    camera.position.set(0, 1.24, 3.55);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.minPolarAngle = 1.08;
    controls.maxPolarAngle = 1.65;
    controls.target.set(0, 0.92, 0);
    controls.update();

    // Anime three-point studio lighting with warm golden rim glow
    const hemi = new THREE.HemisphereLight('#ffeef8', '#423338', 1.24);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff2da', 2.25);
    keyLight.position.set(2.5, 4.2, 3.5);
    keyLight.castShadow = !isSoftwareGl;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#ffd182', 1.55);
    rimLight.position.set(-2.4, 2.8, -2.5);
    scene.add(rimLight);

    // Subtle garden pedestal discs under each character
    const pedGeo = new THREE.CylinderGeometry(0.44, 0.48, 0.05, 32);
    const malePedMat = new THREE.MeshStandardMaterial({ color: '#543c2c', roughness: 0.72 });
    const femalePedMat = new THREE.MeshStandardMaterial({ color: '#543c2c', roughness: 0.72 });

    const malePed = new THREE.Mesh(pedGeo, malePedMat);
    malePed.position.set(-0.72, -0.025, 0);
    malePed.receiveShadow = true;
    scene.add(malePed);

    const femalePed = new THREE.Mesh(pedGeo, femalePedMat);
    femalePed.position.set(0.72, -0.025, 0);
    femalePed.receiveShadow = true;
    scene.add(femalePed);

    const maleRig = buildCharacterRig('male');
    maleRig.root.position.set(-0.72, 0, 0);
    maleRig.hitbox.userData.previewGender = 'male';
    scene.add(maleRig.root);

    const femaleRig = buildCharacterRig('female');
    femaleRig.root.position.set(0.72, 0, 0);
    femaleRig.hitbox.userData.previewGender = 'female';
    scene.add(femaleRig.root);

    // Drifting anime sakura petals inside character preview stage
    const petalCanvas = document.createElement('canvas');
    petalCanvas.width = 32;
    petalCanvas.height = 32;
    const pctx = petalCanvas.getContext('2d')!;
    pctx.fillStyle = '#ffd9e8';
    pctx.beginPath();
    pctx.ellipse(16, 16, 11, 6.5, -0.35, 0, Math.PI * 2);
    pctx.fill();
    const petalTex = new THREE.CanvasTexture(petalCanvas);
    petalTex.colorSpace = THREE.SRGBColorSpace;

    const petalCount = 26;
    const pPositions = new Float32Array(petalCount * 3);
    const pSeeds = new Float32Array(petalCount);
    for (let i = 0; i < petalCount; i++) {
      pPositions[i * 3] = (Math.random() - 0.5) * 3.4;
      pPositions[i * 3 + 1] = Math.random() * 2.4;
      pPositions[i * 3 + 2] = (Math.random() - 0.5) * 1.8;
      pSeeds[i] = Math.random() * Math.PI * 2;
    }
    const petalGeo = new THREE.BufferGeometry();
    petalGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const petalMat = new THREE.PointsMaterial({
      map: petalTex,
      size: 0.085,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const previewPetals = new THREE.Points(petalGeo, petalMat);
    scene.add(previewPetals);

    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const ndc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects([maleRig.hitbox, femaleRig.hitbox], false);
      if (hits.length > 0) {
        const g = hits[0].object.userData.previewGender as CharacterGender | undefined;
        if (g) onSelectRef.current(g);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      const w = container.clientWidth || 520;
      const h = container.clientHeight || 320;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.getElapsedTime();

      const sel = selectedRef.current;
      const maleActive = sel === 'male';

      maleRig.root.scale.setScalar(
        THREE.MathUtils.damp(maleRig.root.scale.x, maleActive ? 1.07 : 0.94, 7, delta),
      );
      femaleRig.root.scale.setScalar(
        THREE.MathUtils.damp(femaleRig.root.scale.x, !maleActive ? 1.07 : 0.94, 7, delta),
      );

      maleRig.root.rotation.y = Math.sin(elapsed * 0.65) * 0.22 + (maleActive ? 0.14 : -0.1);
      femaleRig.root.rotation.y = Math.sin(elapsed * 0.65 + 1.2) * 0.22 + (!maleActive ? -0.14 : 0.1);

      (maleRig.selectionRing.material as THREE.MeshBasicMaterial).opacity = maleActive ? 0.9 : 0.18;
      (femaleRig.selectionRing.material as THREE.MeshBasicMaterial).opacity = !maleActive ? 0.9 : 0.18;

      const pArr = petalGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < petalCount; i++) {
        let py = pArr.getY(i) - delta * 0.26;
        let px = pArr.getX(i) + Math.sin(elapsed * 1.4 + pSeeds[i]) * delta * 0.18;
        if (py < 0.02) {
          py = 2.35;
          px = (Math.random() - 0.5) * 3.4;
        }
        pArr.setY(i, py);
        pArr.setX(i, px);
      }
      pArr.needsUpdate = true;

      updateCharacterAnimation(maleRig, 'idle', elapsed, delta, 0, null);
      updateCharacterAnimation(femaleRig, 'idle', elapsed + 0.7, delta, 0, null);

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        frameId = window.setTimeout(tick, 70);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      maleRig.dispose();
      femaleRig.dispose();
      petalGeo.dispose();
      petalMat.dispose();
      petalTex.dispose();
      pedGeo.dispose();
      malePedMat.dispose();
      femalePedMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className="w-full h-[250px] sm:h-[290px] rounded-xl bg-gradient-to-b from-[#2b2018] via-[#231a13] to-[#1a130e] border border-amber-100/15 overflow-hidden cursor-grab active:cursor-grabbing"
    />
  );
};
