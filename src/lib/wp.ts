// Reads content from WordPress's public REST API (/wp-json/wp/v2/).
// WordPress stays the place where posts are written (by people or the AI helper);
// this front end only reads from it.
import { WP_ORIGIN } from 'astro:env/server';

export const PER_PAGE = 10;

export interface WPRendered { rendered: string }

export interface YoastHead {
  title?: string;
  description?: string;
  canonical?: string;
  robots?: Record<string, string>;
  og_type?: string;
  og_title?: string;
  og_description?: string;
  og_url?: string;
  og_site_name?: string;
  og_image?: { url: string; width?: number; height?: number; type?: string }[];
  twitter_card?: string;
  article_published_time?: string;
  article_modified_time?: string;
  schema?: unknown;
}

export interface WPMedia {
  id: number;
  source_url: string;
  alt_text?: string;
  media_details?: { width?: number; height?: number; sizes?: Record<string, { source_url: string; width: number; height: number }> };
}

export interface WPTerm { id: number; name: string; slug: string; taxonomy: string; link: string; count?: number; description?: string; yoast_head_json?: YoastHead }

export interface WPUser { id: number; name: string; slug: string; description?: string; link: string; yoast_head_json?: YoastHead }

export interface WPPost {
  id: number;
  date: string;
  modified: string;
  slug: string;
  link: string;
  type: 'post' | 'page';
  title: WPRendered;
  content: WPRendered;
  excerpt: WPRendered;
  author: number;
  featured_media: number;
  categories?: number[];
  tags?: number[];
  comment_status?: 'open' | 'closed';
  yoast_head_json?: YoastHead;
  _embedded?: {
    author?: WPUser[];
    'wp:featuredmedia'?: WPMedia[];
    'wp:term'?: WPTerm[][];
  };
}

export interface WPComment {
  id: number;
  post: number;
  parent: number;
  author_name: string;
  date: string;
  content: WPRendered;
}

export interface ListResult<T> { items: T[]; total: number; totalPages: number }

export class WPError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const API = () => `${WP_ORIGIN.replace(/\/$/, '')}/wp-json/wp/v2`;

async function wpGet<T>(path: string, params: Record<string, string | number | undefined> = {}): Promise<ListResult<T>> {
  const url = new URL(API() + path);
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') url.searchParams.set(k, String(v));
  const res = await fetch(url, {
    headers: { accept: 'application/json' },
    // On Cloudflare, keep a short-lived copy of each API answer so WordPress isn't asked twice.
    // @ts-expect-error: `cf` is a Cloudflare-only fetch option.
    cf: { cacheTtl: 120, cacheEverything: true },
  });
  if (res.status === 400 && params.page) return { items: [], total: 0, totalPages: 0 }; // page past the end
  if (!res.ok) throw new WPError(res.status, `WordPress API ${res.status} for ${url.pathname}`);
  const items = (await res.json()) as T[];
  return {
    items,
    total: Number(res.headers.get('x-wp-total') ?? items.length),
    totalPages: Number(res.headers.get('x-wp-totalpages') ?? 1),
  };
}

const EMBED = 'author,wp:featuredmedia,wp:term';

export function getPosts(opts: { page?: number; perPage?: number; categories?: number; tags?: number; author?: number; exclude?: number; search?: string } = {}) {
  return wpGet<WPPost>('/posts', {
    page: opts.page ?? 1,
    per_page: opts.perPage ?? PER_PAGE,
    categories: opts.categories,
    tags: opts.tags,
    author: opts.author,
    exclude: opts.exclude,
    search: opts.search,
    _embed: EMBED,
  });
}

async function first<T>(p: Promise<ListResult<T>>): Promise<T | undefined> {
  return (await p).items[0];
}

export const getPostBySlug = (slug: string) => first(wpGet<WPPost>('/posts', { slug, _embed: EMBED }));
export const getPageBySlug = (slug: string) => first(wpGet<WPPost>('/pages', { slug, _embed: EMBED }));
export const getCategoryBySlug = (slug: string) => first(wpGet<WPTerm>('/categories', { slug }));
export const getTagBySlug = (slug: string) => first(wpGet<WPTerm>('/tags', { slug }));
export const getUserBySlug = (slug: string) => first(wpGet<WPUser>('/users', { slug }));

export async function getComments(postId: number): Promise<WPComment[]> {
  try {
    return (await wpGet<WPComment>('/comments', { post: postId, per_page: 100, order: 'asc' })).items;
  } catch {
    return [];
  }
}

// ---------- helpers for templates ----------

export function featuredImage(post: WPPost, size: 'medium_large' | 'large' | 'full' = 'medium_large') {
  const media = post._embedded?.['wp:featuredmedia']?.[0];
  if (!media?.source_url) return undefined;
  const s = media.media_details?.sizes?.[size] ?? media.media_details?.sizes?.large;
  return {
    src: s?.source_url ?? media.source_url,
    width: s?.width ?? media.media_details?.width,
    height: s?.height ?? media.media_details?.height,
    alt: media.alt_text ?? '',
  };
}

export function postTerms(post: WPPost, taxonomy: 'category' | 'post_tag'): WPTerm[] {
  return (post._embedded?.['wp:term'] ?? []).flat().filter((t) => t.taxonomy === taxonomy);
}

export const authorOf = (post: WPPost) => post._embedded?.author?.[0];

/** Turns any WordPress address (old public host or back-office host) into an address on this site. */
export function localize(html: string | undefined, siteOrigin: string): string {
  if (!html) return '';
  const hosts = new Set([new URL(WP_ORIGIN).host, 'www.ghanamotion.com', 'ghanamotion.com']);
  let out = html;
  for (const h of hosts) out = out.replaceAll(`https://${h}`, siteOrigin).replaceAll(`http://${h}`, siteOrigin);
  return out;
}

/** Path part of a WordPress link, e.g. https://www.ghanamotion.com/music/ -> /music/ */
export const pathOf = (link: string) => {
  try { return new URL(link).pathname; } catch { return link; }
};

export function stripTags(html: string) {
  return html.replace(/<[^>]*>/g, '').replace(/&hellip;|\[&hellip;\]/g, '…').replace(/&#8217;/g, '’').replace(/&#8211;/g, '–').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
}

export function formatDate(iso: string) {
  return new Date(iso + (iso.endsWith('Z') ? '' : 'Z')).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}
