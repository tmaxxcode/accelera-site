// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwind from '@astrojs/tailwind';

// https://astro.build/config
export default defineConfig({
  integrations: [react(), tailwind()],
  output: 'static',
  site: 'https://accelera.studio', // real domain (Name.com, GitHub Pages custom domain)
  trailingSlash: 'always',
  // Retired pages (2026-11-29: answering service and booking product dropped). Old links land on a live page.
  redirects: {
    '/after-hours-answering-service-minnesota/': '/website-design-minnesota/',
    '/online-booking-minnesota/': '/website-design-minnesota/',
    '/lp/booking/': '/website-design-minnesota/',
    '/lp/missed-calls/': '/website-design-minnesota/',
    '/tools/missed-call-calculator/': '/free-website-preview/',
    // 2026-12-11: the free audit became the free website preview.
    '/free-website-audit/': '/free-website-preview/',
  },
  build: {
    inlineStylesheets: 'always',
  },
  // Analytics (populated after GA4/Clarity creation)
  // VITE_ANALYTICS_GCLOUD: process.env.VITE_ANALYTICS_GCLOUD,
  // VITE_CLARITY_ID: process.env.VITE_CLARITY_ID,
});