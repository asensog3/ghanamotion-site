// A tiny stand-in for WordPress's REST API, for building and testing the front end
// without touching the live site. Run: npm run mock, then WP_ORIGIN=http://127.0.0.1:8788 npm run dev
import http from 'node:http';

const PORT = Number(process.env.PORT ?? 8788);
const ORIGIN = `http://127.0.0.1:${PORT}`;

const categories = [
  { id: 23, name: 'Music', slug: 'music', taxonomy: 'category', description: '' },
  { id: 4, name: 'News', slug: 'news', taxonomy: 'category', description: '' },
  { id: 24, name: 'Lyrics', slug: 'lyrics', taxonomy: 'category', description: '' },
].map((c) => ({ ...c, link: `${ORIGIN}/${c.slug}/` }));
const tags = ['afrobeats', 'ghana-music', 'enam'].map((slug, i) => ({ id: 100 + i, name: slug.replace('-', ' '), slug, taxonomy: 'post_tag', link: `${ORIGIN}/tag/${slug}/` }));
const users = [{ id: 1, name: 'Ghanamotion', slug: 'ghanamotion', description: '', link: `${ORIGIN}/author/ghanamotion/` }];

const posts = Array.from({ length: 25 }, (_, i) => {
  const cat = categories[i % 3];
  const slug = i === 0 ? 'enam-africa-deka' : `test-song-${i}`;
  return {
    id: 1000 + i,
    date: new Date(Date.UTC(2026, 11, 23, 16, 18 - i)).toISOString().slice(0, 19),
    modified: '2026-12-23T16:18:00',
    slug,
    link: `${ORIGIN}/${slug}/`,
    type: 'post',
    title: { rendered: i === 0 ? 'Enam &#8211; Africa Deka' : `Test Artist &#8211; Song ${i}` },
    excerpt: { rendered: `<p>A short write-up about song ${i} [&hellip;]</p>` },
    content: { rendered: `<p>Listen below. Also see <a href="${ORIGIN}/music/">more music</a>.</p><iframe src="https://www.youtube.com/embed/lwosmU8Qgc0" width="560" height="315"></iframe>` },
    author: 1,
    featured_media: 500 + i,
    categories: [cat.id],
    tags: [100, 101],
    comment_status: 'open',
    yoast_head_json: { title: `Song ${i} - Ghanamotion.com`, description: `Song ${i} description`, canonical: `${ORIGIN}/${slug}/`, og_image: [{ url: `${ORIGIN}/wp-content/uploads/img-${i}.jpg`, width: 1200, height: 675 }], schema: { '@context': 'https://schema.org', '@graph': [{ '@type': 'Article', url: `${ORIGIN}/${slug}/` }] } },
    _embedded: {
      author: users,
      'wp:featuredmedia': [{ id: 500 + i, source_url: `${ORIGIN}/wp-content/uploads/img-${i}.jpg`, alt_text: '', media_details: { width: 1200, height: 675, sizes: {} } }],
      'wp:term': [[cat], [tags[0], tags[1]]],
    },
  };
});
const pages = [
  { slug: 'contact-us', title: 'Contact Us', content: '<form class="wpcf7-form"><input type="hidden" name="_wpcf7" value="7"><label>Your name<input name="your-name"></label><input type="submit" value="Send"><div class="wpcf7-response-output"></div></form>' },
  { slug: 'privacy-policy', title: 'Privacy Policy', content: '<p>Privacy text.</p>' },
].map((p, i) => ({ id: 2000 + i, date: '2026-12-06T13:47:41', modified: '2026-12-06T13:47:41', slug: p.slug, link: `${ORIGIN}/${p.slug}/`, type: 'page', title: { rendered: p.title }, content: { rendered: p.content }, excerpt: { rendered: '' }, author: 1, featured_media: 0, comment_status: 'closed' }));
const comments = [
  { id: 1, post: 1000, parent: 0, author_name: 'Kofi', date: '2026-12-23T17:00:00', content: { rendered: '<p>Great song!</p>' } },
  { id: 2, post: 1000, parent: 1, author_name: 'Ama', date: '2026-12-23T17:05:00', content: { rendered: '<p>Agreed.</p>' } },
];

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'content-type': 'application/json', ...headers });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}

function list(res, items, q) {
  const per = Number(q.get('per_page') ?? 10);
  const page = Number(q.get('page') ?? 1);
  const totalPages = Math.max(1, Math.ceil(items.length / per));
  if (page > totalPages) return send(res, 400, { code: 'rest_post_invalid_page_number' });
  send(res, 200, items.slice((page - 1) * per, page * per), { 'x-wp-total': String(items.length), 'x-wp-totalpages': String(totalPages) });
}

http.createServer((req, res) => {
  const url = new URL(req.url, ORIGIN);
  const q = url.searchParams;
  const p = url.pathname;
  if (p === '/wp-json/wp/v2/posts') {
    let items = posts;
    if (q.get('slug')) items = items.filter((x) => x.slug === q.get('slug'));
    if (q.get('categories')) items = items.filter((x) => x.categories.includes(Number(q.get('categories'))));
    if (q.get('tags')) items = items.filter((x) => x.tags.includes(Number(q.get('tags'))));
    if (q.get('author')) items = items.filter((x) => x.author === Number(q.get('author')));
    if (q.get('exclude')) items = items.filter((x) => x.id !== Number(q.get('exclude')));
    if (q.get('search')) items = items.filter((x) => x.title.rendered.toLowerCase().includes(q.get('search').toLowerCase()));
    return list(res, items, q);
  }
  if (p === '/wp-json/wp/v2/pages') return list(res, pages.filter((x) => x.slug === q.get('slug')), q);
  if (p === '/wp-json/wp/v2/categories') return list(res, categories.filter((x) => x.slug === q.get('slug')), q);
  if (p === '/wp-json/wp/v2/tags') return list(res, tags.filter((x) => x.slug === q.get('slug')), q);
  if (p === '/wp-json/wp/v2/users') return list(res, users.filter((x) => x.slug === q.get('slug')), q);
  if (p === '/wp-json/wp/v2/comments') return list(res, comments.filter((x) => x.post === Number(q.get('post'))), q);
  if (p.startsWith('/wp-json/contact-form-7/')) return send(res, 200, { status: 'mail_sent', message: 'Thank you for your message. It has been sent.' });
  if (p === '/wp-comments-post.php') return send(res, 302, '', { location: `${ORIGIN}/enam-africa-deka/?unapproved=3#comment-3` });
  if (p === '/feed/') return send(res, 200, `<?xml version="1.0"?><rss><channel><link>${ORIGIN}/</link></channel></rss>`, { 'content-type': 'application/rss+xml' });
  if (p === '/sitemap_index.xml') return send(res, 200, `<?xml version="1.0"?><sitemapindex><sitemap><loc>${ORIGIN}/post-sitemap.xml</loc></sitemap></sitemapindex>`, { 'content-type': 'text/xml' });
  if (p.startsWith('/wp-content/')) return send(res, 200, Buffer.alloc(10), { 'content-type': 'image/jpeg' });
  send(res, 404, { code: 'rest_no_route' });
}).listen(PORT, '127.0.0.1', () => console.log(`mock WordPress on ${ORIGIN}`));
