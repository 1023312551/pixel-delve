import { defineConfig } from 'vite';

export default defineConfig({
  root: '.',
  base: './',
  build: {
    outDir: 'dist',
    target: 'es2020',
    // 单文件构建：把 JS/CSS 全部内联，方便直接分发一个 HTML
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
  },
});
