// Deterministic terrain elevation and winding cobblestone path math

export function pathCenterXAt(z: number): number {
  // Smooth S-curve winding from foreground (z = 16) toward the arched wooden gate (z = -18.5)
  const t = (z + 18.5) / 34.5;
  return Math.sin(t * Math.PI * 1.45) * 1.65 - Math.cos(t * Math.PI * 0.65) * 0.35;
}

export function distanceToPath(x: number, z: number): number {
  const cx = pathCenterXAt(z);
  return Math.abs(x - cx);
}

export function groundHeightAt(x: number, z: number): number {
  // Keep the main path and gate flat and walkable, gently banking flower beds and distant hills
  const dPath = distanceToPath(x, z);
  const bedRise = Math.min(1, Math.max(0, (dPath - 1.5) / 4.2)) * 0.18;

  // Soft countryside undulation outside the central garden
  const radial = Math.sqrt(x * x + z * z);
  const outerHill =
    Math.max(0, radial - 16) * 0.085 * (0.65 + 0.35 * Math.sin(x * 0.14 + z * 0.11));

  // Keep cottage foundation area level
  const dxCottage = x + 12.2;
  const dzCottage = z + 5.2;
  const distCottage = Math.sqrt(dxCottage * dxCottage + dzCottage * dzCottage);
  const cottageFlatten = distCottage < 6.5 ? Math.max(0, (distCottage - 4.5) / 2.0) : 1;

  const microRoll = Math.sin(x * 0.25) * Math.cos(z * 0.22) * 0.04;
  return (bedRise + outerHill * cottageFlatten + microRoll * cottageFlatten);
}
