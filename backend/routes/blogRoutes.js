const router = require('express').Router();
const BlogPost = require('../models/BlogPost');
const originals = require('../data/blogArticles');
const { requireUser } = require('../utils/sessionAuth');

// Saved articles plus the original ones nobody has edited yet.
async function allPosts() {
  const saved = await BlogPost.find({}).select('-__v').lean();
  const taken = new Set(saved.map(post => post.slug));
  return [...saved, ...originals.filter(post => !taken.has(post.slug)).map(post => ({ ...post, publishedAt: new Date(post.publishedAt), published: true }))]
    .sort((a, b) => new Date(b.publishedAt || b.createdAt) - new Date(a.publishedAt || a.createdAt));
}
const minutes = body => Math.max(1, Math.round(body.split(/\s+/).length / 200));
const visible = post => post.published && (!post.publishedAt || new Date(post.publishedAt) <= new Date());
const card = post => ({ slug: post.slug, title: post.title, excerpt: post.excerpt, category: post.category || '', author: post.author || '', image: post.image || '', publishedAt: post.publishedAt, minutes: minutes(post.body) });

// Customers: published articles only. A hidden one answers exactly like one that does not exist.
router.get('/', async (req, res) => {
  try {
    const posts = (await allPosts()).filter(visible);
    const limit = Math.min(24, Math.max(1, parseInt(req.query.limit, 10) || 8)), page = Math.max(1, parseInt(req.query.page, 10) || 1);
    res.json({ posts: posts.slice((page - 1) * limit, page * limit).map(card), total: posts.length, hasMore: page * limit < posts.length });
  } catch { res.status(503).json({ message: 'Articles could not be loaded.' }); }
});

router.get('/manage/all', requireUser(true), async (req, res) => {
  try { res.json(await allPosts()); } catch { res.status(500).json({ message: 'Articles could not be loaded.' }); }
});

router.get('/:slug', async (req, res) => {
  try {
    const posts = (await allPosts()).filter(visible), post = posts.find(item => item.slug === req.params.slug);
    if (!post) return res.status(404).json({ message: 'This article is not available.' });
    const others = posts.filter(item => item !== post);
    const related = [...others.filter(item => item.category === post.category), ...others.filter(item => item.category !== post.category)].slice(0, 3);
    res.json({ ...card(post), body: post.body, related: related.map(card) });
  } catch { res.status(503).json({ message: 'This article could not be loaded.' }); }
});

function readPost(body = {}) {
  const post = {};
  for (const [field, min, max, name] of [['title', 3, 160, 'a title'], ['excerpt', 10, 400, 'a short description'], ['body', 20, 40000, 'the article text'], ['category', 0, 40, 'a shorter category'], ['author', 0, 80, 'a shorter author name'], ['image', 0, 600, 'a shorter picture address']]) {
    const value = body[field] ?? '';
    if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max) throw new Error('Enter ' + name + ' (' + (min ? min + ' to ' : 'up to ') + max.toLocaleString('en-IN') + ' characters).');
    post[field] = value.trim().replace(/\r\n?/g, '\n');
  }
  if (post.image && !/^(https:\/\/[^\s"'<>\\]+|\/assets\/images\/[\w./-]+)$/.test(post.image)) throw new Error('The picture address must start with https://');
  post.published = body.published === true;
  return post;
}

router.post('/', requireUser(true), async (req, res) => {
  let post;
  try { post = readPost(req.body); } catch (error) { return res.status(400).json({ message: error.message }); }
  try {
    const base = post.title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'article';
    const taken = new Set((await allPosts()).map(item => item.slug));
    let slug = base;
    for (let n = 2; taken.has(slug) || slug === 'manage'; n++) slug = base + '-' + n;
    const saved = await BlogPost.create({ ...post, slug, ...(post.published && { publishedAt: new Date() }) });
    res.status(201).json({ success: true, slug: saved.slug });
  } catch { res.status(503).json({ message: 'The article could not be saved. Please try again.' }); }
});

router.put('/:slug', requireUser(true), async (req, res) => {
  let post;
  try { post = readPost(req.body); } catch (error) { return res.status(400).json({ message: error.message }); }
  try {
    const current = (await allPosts()).find(item => item.slug === req.params.slug);
    if (!current) return res.status(404).json({ message: 'This article no longer exists.' });
    // The first publishing date stays, so an edit does not move an old article to the top.
    const publishedAt = current.publishedAt || (post.published ? new Date() : undefined);
    await BlogPost.updateOne({ slug: current.slug }, { $set: { ...post, ...(publishedAt && { publishedAt }) } }, { upsert: true, runValidators: true });
    res.json({ success: true, slug: current.slug });
  } catch { res.status(503).json({ message: 'The article could not be saved. Please try again.' }); }
});
module.exports = router;
