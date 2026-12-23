// @ts-check
import { defineConfig, envField } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import { cacheCloudflare } from '@astrojs/cloudflare/cache';

export default defineConfig({
  site: 'https://www.ghanamotion.com',
  output: 'server',
  // No image resizing or sessions needed: images come straight from WordPress.
  adapter: cloudflare({ imageService: 'passthrough' }),
  session: false,
  // WordPress addresses end in "/"; the middleware adds the slash where it is missing.
  trailingSlash: 'ignore',
  cache: { provider: cacheCloudflare() },
  routeRules: {
    // Pages are cached at Cloudflare for 5 minutes and served stale for 10 more while refreshing,
    // so a new post shows within about 5 minutes and WordPress sees very little traffic.
    '/': { maxAge: 300, swr: 600 },
    '/page/[n]': { maxAge: 300, swr: 600 },
    '/[slug]': { maxAge: 300, swr: 600 },
    '/[slug]/page/[n]': { maxAge: 300, swr: 600 },
    '/tag/[...rest]': { maxAge: 300, swr: 600 },
    '/author/[...rest]': { maxAge: 300, swr: 600 },
  },
  env: {
    schema: {
      // Where WordPress lives. During testing this is the live site; at switch-over it becomes
      // the back-office address, for example https://cms.ghanamotion.com
      WP_ORIGIN: envField.string({ context: 'server', access: 'public', default: 'https://www.ghanamotion.com' }),
      // Optional: AdSense publisher id (ca-pub-...) and Google Analytics id (G-...).
      ADSENSE_CLIENT: envField.string({ context: 'server', access: 'public', optional: true }),
      GA_ID: envField.string({ context: 'server', access: 'public', optional: true }),
    },
  },
});
