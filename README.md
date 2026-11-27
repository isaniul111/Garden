# Eternal Bloom – A Garden of Memories

An interactive 3D romantic flower garden built with React, Three.js, GSAP, Framer Motion (`motion/react`), Tailwind CSS, and Firebase Firestore & Authentication.

## Features

- **10 Procedural 3D Botanical Species**: Sunflower (dominant hero cluster), Red Rose, Pink Rose, Tulip, Daisy, Lavender, Cherry Blossom, Hibiscus, Marigold, and White Lily—each built as multi-part 3D models with animated petal-opening pivots.
- **Fairytale Countryside Setting**: Golden-hour sunset sky dome, sculpted terrain with winding cobblestone path, manicured boxwood hedges, arched wooden garden gate, and a detailed 3D cottage with glowing windows, balcony, chimney smoke, ivy, flower pots, and lanterns.
- **Living Atmosphere**: Wind-animated instanced grass, animated 3D butterflies, bumblebees, distant gliding birds, drifting clouds, golden pollen motes, falling cherry blossom petals, and procedural Web Audio API garden music with mute/unmute controls.
- **Interactive Memory Albums**: Clicking any flower smoothly zooms the camera in, unfurls its 3D petals, releases glowing particles + a rising 3D Polaroid preview, and opens the Polaroid photo album with previous/next transitions.
- **Protected Curator Admin Dashboard (`/admin`)**: Google Sign-In protected dashboard to plant/edit/delete flowers, create/reorder memory albums, and upload/reorder Polaroid photographs.

## Local Development

```bash
npm install
npm run dev
```

## Build & Typecheck

```bash
npm run lint
npm run build
```
