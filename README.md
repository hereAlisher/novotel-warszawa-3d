# Novotel Warszawa Centrum 3D (`novotel-warszawa-3d`)

Interactive 3D architectural web experience for **Novotel Warszawa Centrum** (ul. Marszałkowska 94/98, Warsaw) featuring real-time time-of-day atmosphere, interactive floor-band inspection (Floors 4–31), room galleries, and surrounding Warsaw skyline landmarks (PKiN, Varso Tower, Złota 44, and PKO Rotunda).

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4
- **3D & Geospatial:** Three.js, React Three Fiber, Drei, Postprocessing, CesiumJS
- **State & Motion:** Zustand, Framer Motion, Lucide React

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy the environment template and add your local tokens:
   ```bash
   cp .env.example .env
   ```
   - `VITE_CESIUM_ION_TOKEN`: Cesium Ion access token for the 3D geospatial Warsaw tileset. For any public deployment, restrict this token to your allowed domain(s) in the Cesium Ion dashboard.
   - `GEMINI_API_KEY` *(optional)*: Used only by the local helper script `scripts/generate_room_videos.py` and never bundled into the web app.
3. Start the development server:
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   ```

## Security Notes

- `.env`, nested `**/.env`, `.vscode/`, private key files (`*.pem`, `*.key`), and Python bytecode (`__pycache__/`) are excluded via `.gitignore`.
- Never commit real API keys or tokens; use `.env.example` for documentation only.

## License & Usage Rights

**Copyright © 2026 Alisher** (`herealisher@gmail.com`) **— All Rights Reserved.**

This repository is public strictly for viewing and showcase purposes. You may **not** copy, modify, redistribute, deploy, or use any part of this codebase or its assets (commercially or non-commercially) without prior written permission from the author. See [LICENSE](./LICENSE) for full terms.
