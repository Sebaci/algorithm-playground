import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Deployed to GitHub Pages at https://sebaci.github.io/algorithm-playground/
export default defineConfig({
  base: '/algorithm-playground/',
  plugins: [react()],
});
