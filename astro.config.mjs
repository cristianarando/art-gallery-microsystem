import { defineConfig } from 'astro/config';
import node from '@astrojs/node';

export default defineConfig({
  site: 'https://aureliagallery.art',
  output: 'server',
  adapter: node({
    mode: 'standalone'
  }),
  trailingSlash: 'ignore',
  security: {
    checkOrigin: false
  },
  build: {
    inlineStylesheets: 'auto'
  },
  vite: {
    ssr: {
      external: ['node:sqlite']
    },
    build: {
      rollupOptions: {
        external: ['node:sqlite']
      }
    }
  }
});
