import { bindings, defineConfig } from 'cf/config';

// Cloudflare settings for the new front end. Deploy with: npm run deploy
export default defineConfig((ctx) => ({
  worker: {
    name: 'ghanamotion',
    compatibilityDate: '2026-12-01',
    env: {
      // Where WordPress lives. Change to the back-office address at switch-over.
      WP_ORIGIN: bindings.text(ctx.mode === 'development' ? 'http://127.0.0.1:8788' : 'https://www.ghanamotion.com'),
    },
  },
}));
