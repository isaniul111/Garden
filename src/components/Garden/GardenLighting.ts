import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const SUN_DIR = new THREE.Vector3(0.42, 0.28, -0.86).normalize();
export const MOON_DIR = new THREE.Vector3(-0.34, 0.34, -0.88).normalize();

export interface GardenLightingHandle {
  update: (nightFactor: number) => void;
  dispose: () => void;
}

const _dayBg = new THREE.Color('#ecd2c6');
const _nightBg = new THREE.Color('#121c3a');

const _dayHemiSky = new THREE.Color('#8dc5ff');
const _nightHemiSky = new THREE.Color('#6585cf');
const _dayHemiGround = new THREE.Color('#5c6f34');
const _nightHemiGround = new THREE.Color('#1e2b32');

const _daySunColor = new THREE.Color('#ffd488');
const _nightMoonColor = new THREE.Color('#bfd8ff');

const _dayFillColor = new THREE.Color('#ffe8cf');
const _nightFillColor = new THREE.Color('#82a0de');

const _sunPos = SUN_DIR.clone().multiplyScalar(32);
const _moonPos = MOON_DIR.clone().multiplyScalar(32);

export function setupGardenLighting(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): GardenLightingHandle {
  // Procedural Studio / Outdoor Reflection Environment (RoomEnvironment)
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  pmremGenerator.dispose();

  // Makoto Shinkai golden-hour / moonlit atmospheric exponential fog
  const fog = new THREE.FogExp2('#ecd2c6', 0.0115);
  scene.fog = fog;
  scene.background = _dayBg.clone();

  // Sky / Earth Hemisphere fill (vibrant cel-shaded sky bounce)
  const hemiLight = new THREE.HemisphereLight('#8dc5ff', '#5c6f34', 1.05);
  hemiLight.position.set(0, 35, 0);
  scene.add(hemiLight);

  // Primary Celestial Key Light (tracks Sun by Day, Moon by Night)
  const keyLight = new THREE.DirectionalLight('#ffd488', 2.65);
  keyLight.position.copy(_sunPos);
  keyLight.target.position.set(0, 0, 2);
  scene.add(keyLight.target);
  scene.add(keyLight);

  if (!isSoftwareGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    const d = 22;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 70;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.025;
  }

  // Soft front-fill bounce light so foreground flower petals & anime characters pop
  const frontFill = new THREE.DirectionalLight('#ffe8cf', 0.85);
  frontFill.position.set(-8, 9, 18);
  scene.add(frontFill);

  return {
    update: (nightFactor: number) => {
      fog.color.copy(_dayBg).lerp(_nightBg, nightFactor);
      fog.density = THREE.MathUtils.lerp(0.0115, 0.0135, nightFactor);
      if (scene.background instanceof THREE.Color) {
        scene.background.copy(fog.color);
      }

      hemiLight.color.copy(_dayHemiSky).lerp(_nightHemiSky, nightFactor);
      hemiLight.groundColor.copy(_dayHemiGround).lerp(_nightHemiGround, nightFactor);
      hemiLight.intensity = THREE.MathUtils.lerp(1.05, 0.68, nightFactor);

      keyLight.position.copy(_sunPos).lerp(_moonPos, nightFactor);
      keyLight.color.copy(_daySunColor).lerp(_nightMoonColor, nightFactor);
      keyLight.intensity = THREE.MathUtils.lerp(2.65, 1.32, nightFactor);

      frontFill.color.copy(_dayFillColor).lerp(_nightFillColor, nightFactor);
      frontFill.intensity = THREE.MathUtils.lerp(0.85, 0.52, nightFactor);

      scene.environmentIntensity = THREE.MathUtils.lerp(1.05, 0.54, nightFactor);
    },
    dispose: () => {
      envRT.dispose();
    },
  };
}
