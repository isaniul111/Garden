import * as THREE from 'three';

export interface AnimeCelOptions {
  /** Color mixed into shadowed areas (prevents muddy grey/black shadows) */
  shadowTint?: string;
  /** Color of the sunlit Fresnel anime rim light */
  rimColor?: string;
  /** Intensity of the Fresnel rim glow (0.15 - 0.75) */
  rimStrength?: number;
  /** Number of soft cel bands (2.5 - 4.0) */
  celSteps?: number;
  /** Softness of transition between lit and cel shadow band */
  bandSoftness?: number;
  /** Optional glossy anime hair halo highlight band */
  hairSpecular?: boolean;
  /** Optional unique shader cache tag when chained after a custom vertex onBeforeCompile */
  cacheTag?: string;
}

/**
 * Enhances any MeshStandardMaterial or MeshPhysicalMaterial with authentic
 * anime cel-shading: warm/cool tinted shadow bands, crisp sunlit highlights,
 * luminous Fresnel rim lighting, and optional anime hair angel-ring sheen.
 * Preserves full Three.js skinning, instancing, bump/normal maps, and shadow maps.
 */
export function applyAnimeCelShading<T extends THREE.MeshStandardMaterial>(
  material: T,
  options: AnimeCelOptions = {},
): T {
  const shadowTint = new THREE.Color(options.shadowTint ?? '#7e6a96');
  const rimColor = new THREE.Color(options.rimColor ?? '#fff1be');
  const rimStrength = options.rimStrength ?? 0.38;
  const celSteps = options.celSteps ?? 3.0;
  const bandSoftness = options.bandSoftness ?? 0.08;
  const hairSpecular = options.hairSpecular ? 1.0 : 0.0;

  const prevCompile = material.onBeforeCompile;
  const keyTag = `anime-cel-${options.cacheTag ?? 'std'}-${shadowTint.getHexString()}-${rimColor.getHexString()}-${rimStrength}-${celSteps}-${hairSpecular}`;
  material.customProgramCacheKey = () => keyTag;

  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) {
      prevCompile(shader, renderer);
    }

    shader.uniforms.uAnimeShadowTint = { value: shadowTint };
    shader.uniforms.uAnimeRimColor = { value: rimColor };
    shader.uniforms.uAnimeRimStrength = { value: rimStrength };
    shader.uniforms.uAnimeCelSteps = { value: celSteps };
    shader.uniforms.uAnimeSoftness = { value: bandSoftness };
    shader.uniforms.uAnimeHairSpec = { value: hairSpecular };

    shader.fragmentShader =
      `
      uniform vec3 uAnimeShadowTint;
      uniform vec3 uAnimeRimColor;
      uniform float uAnimeRimStrength;
      uniform float uAnimeCelSteps;
      uniform float uAnimeSoftness;
      uniform float uAnimeHairSpec;
      ` +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        // Quantize combined diffuse + specular irradiance into luminous anime cel steps
        float lum = dot(outgoingLight, vec3(0.299, 0.587, 0.114));
        float stepCoord = clamp(lum, 0.0, 1.35) * uAnimeCelSteps;
        float baseBand = floor(stepCoord);
        float fracBand = smoothstep(0.5 - uAnimeSoftness, 0.5 + uAnimeSoftness, fract(stepCoord));
        float quantizedLum = (baseBand + fracBand) / uAnimeCelSteps;

        // Preserve vibrant saturation while lifting shadows with warm/cool anime tint
        float lumRatio = clamp(quantizedLum / max(lum, 0.001), 0.72, 1.28);
        vec3 celColor = outgoingLight * mix(1.0, lumRatio, 0.62);

        float shadowMask = 1.0 - smoothstep(0.14, 0.48, lum);
        vec3 tintedShadow = diffuseColor.rgb * uAnimeShadowTint * 0.92;
        celColor = mix(celColor, max(celColor, tintedShadow), shadowMask * 0.52);

        // Anime Fresnel rim highlight (Makoto Shinkai backlit glow)
        vec3 viewDirN = normalize(vViewPosition);
        float fresnel = pow(1.0 - clamp(abs(dot(normal, viewDirN)), 0.0, 1.0), 3.1);
        float rimLit = smoothstep(0.18, 0.68, lum + 0.25);
        celColor += uAnimeRimColor * fresnel * uAnimeRimStrength * rimLit;

        // Optional anime hair glossy "angel halo" highlight ribbon
        if (uAnimeHairSpec > 0.5) {
          float hairBand = smoothstep(0.26, 0.48, abs(normal.y + viewDirN.y * 0.45)) *
                           (1.0 - smoothstep(0.52, 0.76, abs(normal.y + viewDirN.y * 0.45)));
          float frontLit = smoothstep(0.15, 0.7, dot(normal, viewDirN));
          celColor += uAnimeRimColor * hairBand * frontLit * 0.28;
        }

        outgoingLight = celColor;
        #include <opaque_fragment>
        `,
      );
  };

  material.needsUpdate = true;
  return material;
}

/**
 * Creates a clean inverted-hull anime ink outline material that supports both
 * static meshes and SkinnedMesh bone deformations, plus horizon fog fade-out.
 */
export function createAnimeOutlineMaterial(
  colorHex = '#3c241e',
  outlineWidth = 0.0038,
): THREE.MeshLambertMaterial {
  const outlineColor = new THREE.Color(colorHex);
  const mat = new THREE.MeshLambertMaterial({
    color: outlineColor,
    side: THREE.BackSide,
  });

  mat.customProgramCacheKey = () => `anime-outline-${colorHex}-${outlineWidth}`;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uOutlineColor = { value: outlineColor };
    shader.uniforms.uOutlineWidth = { value: outlineWidth };

    shader.vertexShader =
      `uniform float uOutlineWidth;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        transformed += normalize(objectNormal) * uOutlineWidth;
        `,
      );

    shader.fragmentShader =
      `uniform vec3 uOutlineColor;\n` +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        outgoingLight = uOutlineColor;
        #include <opaque_fragment>
        `,
      );
  };

  return mat;
}

/**
 * Attaches an inverted-hull anime outline SkinnedMesh synced to the exact Skeleton.
 */
export function createOutlinedSkinnedMesh(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  outlineMaterial: THREE.Material,
  skeleton: THREE.Skeleton,
): { main: THREE.SkinnedMesh; outline: THREE.SkinnedMesh } {
  const main = new THREE.SkinnedMesh(geometry, material);
  main.castShadow = true;
  main.receiveShadow = true;
  main.frustumCulled = false;
  main.bind(skeleton);

  const outline = new THREE.SkinnedMesh(geometry, outlineMaterial);
  outline.castShadow = false;
  outline.receiveShadow = false;
  outline.frustumCulled = false;
  outline.bind(skeleton);

  return { main, outline };
}
