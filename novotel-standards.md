---
trigger: always_on
---

# Novotel Warszawa Centrum 3D — Non-Negotiable Rules

1. **State & Input:** All camera modes (`story` | `orbit` | `floor-preview`), `timeOfDay` (0–1), `hoveredFloorBand`, and `drawerOpen` MUST live in `src/store/useHotelStore.ts` (Zustand). NEVER use `@react-three/drei`'s `<ScrollControls>`.
2. **Design Palette:** Strictly enforce `#090D16` (Obsidian canvas), `#0E4D5C` (Novotel Teal), `#E87A3E` (Burnt Amber), and `#F8FAFC` / `#94A3B8` typography. No generic SaaS rainbow gradients.
3. **3D Aesthetics:** Surrounding Warsaw blocks must use a refined matte architectural-maquette look with atmospheric fog; hero detail goes to Novotel, PKiN, Varso Tower, Złota 44, and PKO Rotunda.
4. **Real Assets Only:** Always wire `/public/assets/rooms/standard/` and `/public/assets/rooms/superior/` images with graceful fallbacks—never leave SVG dummy rooms.
5. **Verification Gate:** Before marking any task complete, run `npm run build` and confirm zero TypeScript or WebGL console errors.