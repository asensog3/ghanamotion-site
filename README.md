# Ghanamotion.com front end

A light Astro site that shows ghanamotion.com's posts, read live from WordPress. WordPress stays
the back office: people and the AI helper keep writing there exactly as today. Readers get this
site instead of the JNews theme.

- **Stack:** Astro 7, served by Cloudflare Workers (`@astrojs/cloudflare`).
- **Content:** WordPress REST API (`/wp-json/wp/v2/`): posts, pages, categories, tags, authors,
  comments, and Yoast SEO fields (`yoast_head_json`).
- **Caching:** each page is cached at Cloudflare for 5 minutes and served stale for 10 more while it
  refreshes (`routeRules` in `astro.config.mjs`), so a new post shows within about 5 minutes.
- **Page weight:** the home page is about 8 KB of HTML, one 4 KB stylesheet and one tiny script
  (cookie banner), plus images.

## Addresses kept from WordPress

| Address | Served by |
| --- | --- |
| `/`, `/page/2/` | Latest posts (`src/pages/index.astro`, `src/pages/page/[n].astro`) |
| `/?s=term` | Search |
| `/post-name/` | Post, or page (Contact Us, Privacy Policy), or category (`/music/`, `/news/`, `/lyrics/`) |
| `/music/page/2/` | Category pages |
| `/tag/name/`, `/author/name/` (+ `/page/N/`) | Tag and author pages |
| `/wp-content/…`, `/wp-json/…`, `/feed/`, Yoast sitemaps, `/robots.txt`, `/ads.txt`, `/wp-comments-post.php` | Passed straight through to WordPress (`src/middleware.ts`), with WordPress addresses rewritten to this site's |
| `/wp-admin/`, `/wp-login.php` | Redirected to the WordPress back office |
| `/post-name` (no slash) | 301 to `/post-name/` |

Comments are shown from WordPress and new ones go to WordPress's own comment handler, so Akismet
keeps filtering. The Contact Us form is WordPress's Contact Form 7 form, sent to its API by
`public/scripts/cf7.js`.

## Settings

- `cloudflare.config.ts`: `WP_ORIGIN` is where WordPress lives. While testing it is the live site
  (`https://www.ghanamotion.com`). At switch-over, WordPress moves to its own address (for example
  `https://cms.ghanamotion.com`) and `WP_ORIGIN` changes to that.
- Optional variables `ADSENSE_CLIENT` (ca-pub-…) and `GA_ID` (G-…) turn on AdSense and Google
  Analytics; add them in `cloudflare.config.ts` the same way.
- `src/lib/site.ts`: site name, tagline and social profile links.

## Working on it

```sh
npm install
npm run mock      # stand-in WordPress on http://127.0.0.1:8788 (no live site needed)
npm run dev       # in another terminal; dev mode reads from the stand-in
npm run build
npm run deploy    # builds and deploys to Cloudflare (needs a Cloudflare login)
```

## Known gaps before switch-over

- WordPress sees every commenter as coming from Cloudflare's address. Set WordPress to trust the
  `X-Forwarded-For` header (or use Cloudflare's plugin) so Akismet sees the real visitor.
- Social profile links in the footer are empty until filled in `src/lib/site.ts`.
- View and share counters and the theme's login pop-up are not carried over.
- Tested against the stand-in WordPress only; it has not yet run against the live site's API.
