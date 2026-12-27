import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://rpwatch.esvn.tech',
  output: 'static',
  build: {
    format: 'directory',
  },
});
