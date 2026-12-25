// Runs before every page. Three jobs:
// 1. Pass WordPress-only addresses (images, API, feeds, sitemaps, comment form, ads.txt) straight
//    through to WordPress, so old links, Yoast sitemaps and the AI helper keep working.
// 2. Send people who open /wp-admin/ or /wp-login.php to the WordPress back office.
// 3. Add the trailing slash WordPress addresses always had (/post-name -> /post-name/).
// 4. Keep search engines off any address that isn't ghanamotion.com itself (such as the
//    workers.dev test address), so the test site is never indexed as a copy of the real one.
import { defineMiddleware } from 'astro:middleware';
import { WP_ORIGIN } from 'astro:env/server';

const PASS_THROUGH = [
  /^\/wp-content\//,
  /^\/wp-includes\//,
  /^\/wp-json(\/|$)/,
  /^\/wp-comments-post\.php$/,
  /^\/xmlrpc\.php$/,
  /^\/(.+\/)?feed\/?$/, // /feed/, /music/feed/, /post-name/feed/
  /^\/sitemap(_index)?\.xml$/,
  /^\/[a-z0-9_-]+-sitemap\d*\.xml$/, // Yoast: post-sitemap.xml, post_tag-sitemap2.xml …
  /^\/main-sitemap\.xsl$/,
  /^\/robots\.txt$/,
  /^\/ads\.txt$/,
];
const BACK_OFFICE = [/^\/wp-admin(\/|$)/, /^\/wp-login\.php$/];
// Text answers whose WordPress addresses must be rewritten to this site's address.
const REWRITE_TYPES = /xml|rss|atom|xsl|text\/plain|json|html/;

const LIVE_HOSTS = new Set(['www.ghanamotion.com', 'ghanamotion.com']);

export const onRequest = defineMiddleware(async (context, next) => {
  if (LIVE_HOSTS.has(context.url.host)) return route(context, next);

  if (context.url.pathname === '/robots.txt') {
    return new Response('User-agent: *\nDisallow: /\n', {
      headers: { 'content-type': 'text/plain; charset=utf-8', 'x-robots-tag': 'noindex, nofollow' },
    });
  }
  const res = await route(context, next);
  const headers = new Headers(res.headers);
  headers.set('x-robots-tag', 'noindex, nofollow');
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
});

const route: Parameters<typeof defineMiddleware>[0] = async (context, next) => {
  const url = context.url;
  const path = url.pathname;
  const wp = new URL(WP_ORIGIN);
  const sameHost = wp.host === url.host;

  if (BACK_OFFICE.some((r) => r.test(path))) {
    if (sameHost) return next();
    return context.redirect(new URL(path + url.search, wp).href, 302);
  }

  if (PASS_THROUGH.some((r) => r.test(path))) {
    if (sameHost) return next(); // would loop back to this site
    return passThrough(context.request, url, wp);
  }

  // Add the trailing slash for page addresses (not files like /favicon.ico, not error pages).
  if (path === '/404' || path === '/500') return next();
  if ((context.request.method === 'GET' || context.request.method === 'HEAD') && !path.endsWith('/') && !/\.[a-z0-9]+$/i.test(path)) {
    return context.redirect(path + '/' + url.search, 301);
  }

  return next();
};

async function passThrough(request: Request, url: URL, wp: URL): Promise<Response> {
  const target = new URL(url.pathname + url.search, wp);
  const headers = new Headers(request.headers);
  headers.delete('host');
  headers.set('x-forwarded-host', url.host);
  headers.set('x-forwarded-proto', url.protocol.replace(':', ''));
  const ip = request.headers.get('cf-connecting-ip');
  if (ip) headers.set('x-forwarded-for', ip);

  const hasBody = !['GET', 'HEAD'].includes(request.method);
  const res = await fetch(target, {
    method: request.method,
    headers,
    body: hasBody ? await request.arrayBuffer() : undefined,
    redirect: 'manual',
  });

  const out = new Headers(res.headers);
  const location = out.get('location');
  if (location) out.set('location', swapHost(location, wp, url));

  const type = out.get('content-type') ?? '';
  // Images and other files stream through untouched.
  if (!REWRITE_TYPES.test(type) || url.pathname.startsWith('/wp-content/')) {
    return new Response(res.body, { status: res.status, headers: out });
  }
  const body = swapHost(await res.text(), wp, url);
  out.delete('content-length');
  out.delete('content-encoding');
  return new Response(body, { status: res.status, headers: out });
}

function swapHost(text: string, wp: URL, site: URL): string {
  const hosts = new Set([wp.host, 'www.ghanamotion.com', 'ghanamotion.com']);
  hosts.delete(site.host);
  let out = text;
  for (const h of hosts) {
    out = out.replaceAll(`https://${h}`, site.origin).replaceAll(`http://${h}`, site.origin).replaceAll(`https:\\/\\/${h}`, site.origin.replace(/\//g, '\\/'));
  }
  return out;
}
