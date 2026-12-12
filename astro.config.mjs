import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import vercel from '@astrojs/vercel';

const isVercelBuild =
  process.env.VERCEL === '1' ||
  process.env.VERCEL === 'true' ||
  process.env.ASTRO_ADAPTER === 'vercel';

export default defineConfig({
  site: 'https://aureliagallery.art',
  output: 'server',
  adapter: isVercelBuild ? vercel() : node({ mode: 'standalone' }),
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
