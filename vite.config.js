import { defineConfig } from 'vite';

export default defineConfig({
  // './' makes every asset path relative, so the build works on GitHub Pages
  // no matter what your repository is called (https://<user>.github.io/<repo>/).
  base: './',
  build: { outDir: 'dist', assetsDir: 'assets', sourcemap: false, chunkSizeWarningLimit: 1200 }
});
