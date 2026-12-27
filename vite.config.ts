import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import cesiumModule from 'vite-plugin-cesium';

const cesium = (
  typeof cesiumModule === 'function' ? cesiumModule : cesiumModule.default
) as () => Plugin;

export default defineConfig({
  plugins: [react(), tailwindcss(), cesium()],
});
