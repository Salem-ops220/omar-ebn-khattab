import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwind from '@astrojs/tailwind';
import mdx from '@astrojs/mdx';
import { omarSchoolAdminPlugin } from './src/lib/admin-server-plugin.mjs';

export default defineConfig({
  site: 'https://omar-school.tn',
  output: 'static',
  integrations: [
    react(),
    tailwind({
      applyBaseStyles: false,
    }),
    mdx(),
  ],
  vite: {
    plugins: [omarSchoolAdminPlugin()],
  },
  build: {
    format: 'directory',
  },
});
