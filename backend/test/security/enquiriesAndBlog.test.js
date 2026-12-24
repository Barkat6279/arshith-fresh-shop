const test = require('node:test'), assert = require('node:assert/strict'), crypto = require('node:crypto'), express = require('express');
const { connectTestDatabase } = require('./localMongo');

test('contact, franchise and blog', async t => {
  const mongoose = await connectTestDatabase('enquiries_blog');
  process.env.SESSION_SECRET = crypto.randomBytes(48).toString('hex');
  const alerts = [];
  require('../../utils/notificationService').sendAdminEventAlert = async alert => { alerts.push(alert); };
  const { issueSession } = require('../../utils/sessionAuth');
  const User = require('../../models/User'), Enquiry = require('../../models/Enquiry'), BlogPost = require('../../models/BlogPost');
  await Enquiry.init(); await BlogPost.init();
  const app = express();
  app.use(express.json());
  app.set('trust proxy', true);
  app.use('/api/enquiries', require('../../routes/enquiryRoutes'));
  app.use('/api/blog', require('../../routes/blogRoutes'));
  const server = await new Promise(ok => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  t.after(async () => { await new Promise(ok => server.close(ok)); await mongoose.disconnect(); delete process.env.SESSION_SECRET; });
  let visitor = 1;
  const call = async (method, route, data, token, ip = '10.9.0.' + (visitor++ % 250)) => {
    const r = await fetch('http://127.0.0.1:' + server.address().port + '/api' + route, { method, headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip, ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: data && JSON.stringify(data) });
    return { status: r.status, body: await r.json() };
  };
  const user = role => User.create({ name: role, email: role + '@example.invalid', emailVerified: true, phone: role === 'admin' ? '9876543211' : '9876543212', password: 'fixture-password', role });
  const buyer = await user('customer');
  const admin = issueSession(await user('admin')), customer = issueSession(buyer);
  const id = () => crypto.randomUUID();
  const support = extra => ({ requestId: id(), name: ' Asha Rao ', email: 'Asha@Example.com', phone: '+91 98765 43210', topic: 'delivery', message: 'Where is my parcel please?', ...extra });
  const franchise = extra => ({ requestId: id(), name: 'Ravi Kumar', email: 'ravi@example.com', phone: '9876543210', city: 'Mysuru', state: 'Karnataka', pincode: '570001', ...extra });

  await t.test('each form is saved under its own type', async () => {
    const a = await call('POST', '/enquiries/support', support({ type: 'franchise', status: 'closed', orderId: 'AF100' }));
    assert.equal(a.status, 201); assert.match(a.body.reference, /^EQ-[0-9A-F]{8}$/);
    const b = await call('POST', '/enquiries/franchise', franchise({ type: 'support', budget: '10 lakh' }));
    assert.equal(b.status, 201);
    const s = await Enquiry.findOne({ type: 'support' }).lean(), f = await Enquiry.findOne({ type: 'franchise' }).lean();
    assert.equal(s.name, 'Asha Rao'); assert.equal(s.email, 'asha@example.com'); assert.equal(s.phone, '9876543210'); assert.equal(s.status, 'new'); assert.equal(s.orderId, 'AF100');
    assert.equal(f.city, 'Mysuru'); assert.equal(f.budget, '10 lakh'); assert.equal(f.topic, undefined);
    assert.deepEqual(alerts.map(x => x.subject), ['New customer enquiry', 'New franchise application']);
  });
  await t.test('the same form sent again, or twice at once, is saved once', async () => {
    const form = support(), before = await Enquiry.countDocuments();
    const answers = await Promise.all([1, 2, 3].map(() => call('POST', '/enquiries/support', form)));
    assert(answers.every(x => [200, 201].includes(x.status))); assert.equal(new Set(answers.map(x => x.body.reference)).size, 1);
    assert.equal(await Enquiry.countDocuments(), before + 1);
    assert.equal((await call('POST', '/enquiries/support', support({ requestId: form.requestId, email: 'other@example.com' }))).status, 409);
  });
  await t.test('wrong details are refused with the box they belong to', async () => {
    const before = await Enquiry.countDocuments();
    for (const [field, value] of [['name', ''], ['name', { $ne: null }], ['email', 'bad'], ['phone', '12345'], ['topic', 'constructor'], ['message', 'short'], ['message', 'x'.repeat(2001)], ['orderId', { a: 1 }]]) {
      const r = await call('POST', '/enquiries/support', support({ [field]: value }));
      assert.equal(r.status, 400, field); assert.equal(r.body.field, field);
    }
    for (const [field, value] of [['city', ''], ['state', 'Texas'], ['pincode', '012345'], ['pincode', '5700'], ['budget', 'x'.repeat(101)]]) {
      const r = await call('POST', '/enquiries/franchise', franchise({ [field]: value }));
      assert.equal(r.status, 400, field); assert.equal(r.body.field, field);
    }
    assert.equal((await call('POST', '/enquiries/support', support({ requestId: { $ne: 1 } }))).status, 400);
    assert.equal(await Enquiry.countDocuments(), before);
  });
  await t.test('only an administrator can read enquiries or change their status', async () => {
    for (const [who, status] of [[undefined, 401], [customer, 403]]) {
      for (const type of ['support', 'franchise']) assert.equal((await call('GET', '/enquiries?type=' + type, undefined, who)).status, status);
      const one = await Enquiry.findOne();
      assert.equal((await call('PATCH', '/enquiries/' + one._id, { status: 'closed' }, who)).status, status);
    }
    const s = await call('GET', '/enquiries?type=support', undefined, admin), f = await call('GET', '/enquiries?type=franchise', undefined, admin);
    assert(s.body.length === 2 && s.body.every(x => x.type === 'support' && x.topicName === 'Delivery related' && !x.requestId));
    assert(f.body.length === 1 && f.body[0].type === 'franchise');
    assert.equal((await call('GET', '/enquiries', undefined, admin)).status, 400);
    assert.equal((await call('PATCH', '/enquiries/' + f.body[0]._id, { status: 'in-progress', type: 'support' }, admin)).status, 200);
    const saved = await Enquiry.findById(f.body[0]._id); assert.equal(saved.status, 'in-progress'); assert.equal(saved.type, 'franchise');
    assert.equal((await call('PATCH', '/enquiries/' + f.body[0]._id, { status: 'gone' }, admin)).status, 400);
    assert.equal((await call('PATCH', '/enquiries/nope', { status: 'closed' }, admin)).status, 404);
  });
  await t.test('one visitor cannot flood the inbox', async () => {
    let last; for (let n = 0; n < 21; n++) last = await call('POST', '/enquiries/franchise', {}, undefined, '10.8.8.8');
    assert.equal(last.status, 429);
  });
  await t.test('deleting an account removes its enquiries', async () => {
    await call('POST', '/enquiries/support', support({ email: buyer.email }));
    assert.equal(await Enquiry.countDocuments({ email: buyer.email }), 1);
    const others = await Enquiry.countDocuments({ email: { $ne: buyer.email } });
    assert.equal(await require('../../utils/deleteAccount').deleteCustomerAccount(buyer), true);
    assert.equal(await Enquiry.countDocuments({ email: buyer.email }), 0); assert.equal(await Enquiry.countDocuments(), others);
  });

  const post = extra => ({ title: 'New <b>Harvest</b> Story', excerpt: 'A short description here.', body: 'First paragraph of the story.\n\n## Heading', ...extra });
  await t.test('customers see published articles only', async () => {
    const list = await call('GET', '/blog'); assert.equal(list.status, 200); assert.equal(list.body.total, 4); assert(!('body' in list.body.posts[0]));
    const paged = await call('GET', '/blog?limit=3'); assert.equal(paged.body.posts.length, 3); assert.equal(paged.body.hasMore, true);
    assert.equal((await call('GET', '/blog?limit=3&page=2')).body.posts.length, 1);
    const one = await call('GET', '/blog/cold-pressed-oils'); assert.match(one.body.body, /## Benefits of Wood-Pressed Oils/); assert.equal(one.body.related.length, 3);
    const draft = await call('POST', '/blog', post(), admin); assert.equal(draft.status, 201); assert.equal(draft.body.slug, 'new-b-harvest-b-story');
    assert.equal((await call('GET', '/blog')).body.total, 4); assert.equal((await call('GET', '/blog/' + draft.body.slug)).status, 404);
    assert.equal((await call('PUT', '/blog/' + draft.body.slug, post({ published: true }), admin)).status, 200);
    const now = await call('GET', '/blog'); assert.equal(now.body.total, 5); assert.equal(now.body.posts[0].slug, draft.body.slug);
  });
  await t.test('an original article can be edited or hidden without losing its date', async () => {
    assert.equal((await call('PUT', '/blog/dry-fish', post({ title: 'Edited', published: true }), admin)).status, 200);
    const edited = await call('GET', '/blog/dry-fish'); assert.equal(edited.body.title, 'Edited'); assert.match(edited.body.publishedAt, /^2024-08-15/);
    await call('PUT', '/blog/dry-fish', post({ title: 'Edited' }), admin);
    assert.equal((await call('GET', '/blog/dry-fish')).status, 404);
    assert.equal((await call('GET', '/blog/manage/all', undefined, admin)).body.length, 5);
  });
  await t.test('only an administrator can write articles, and only safe pictures are accepted', async () => {
    for (const who of [undefined, issueSession(await User.create({ name: 'c', email: 'c2@example.invalid', emailVerified: true, phone: '9876543213', password: 'fixture-password', role: 'customer' }))]) {
      assert([401, 403].includes((await call('POST', '/blog', post(), who)).status)); assert([401, 403].includes((await call('PUT', '/blog/dry-fish', post(), who)).status)); assert([401, 403].includes((await call('GET', '/blog/manage/all', undefined, who)).status));
    }
    for (const image of ['javascript:alert(1)', 'http://x.com/a.jpg', 'https://x.com/a" onerror="x']) assert.equal((await call('POST', '/blog', post({ image }), admin)).status, 400, image);
    assert.equal((await call('POST', '/blog', post({ title: { $gt: '' } }), admin)).status, 400);
    assert.equal((await call('PUT', '/blog/none', post(), admin)).status, 404);
  });
});
