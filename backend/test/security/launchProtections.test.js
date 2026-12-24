const test = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const { clientIp, createLimiter, limitRequests, passwordGuard } = require('../../utils/rateLimit');
const { cleanReviewPictures, PictureError } = require('../../utils/reviewPictures');

const request = (remoteAddress, headers = {}) => ({ socket: { remoteAddress }, get: name => headers[name] });
const tries = (guard, count) => { for (let i = 0; i < count; i++) guard.failed(); };

test('visitors are told apart behind the proxy, and a direct visitor cannot pretend', () => {
  assert.equal(clientIp(request('10.1.2.3', { 'cf-connecting-ip': '198.51.100.7', 'x-forwarded-for': '9.9.9.9' })), '198.51.100.7');
  assert.equal(clientIp(request('::ffff:10.1.2.3', { 'x-forwarded-for': '198.51.100.8, 10.0.0.1' })), '198.51.100.8');
  assert.equal(clientIp(request('203.0.113.5', { 'cf-connecting-ip': '198.51.100.7' })), '203.0.113.5');
  assert.equal(clientIp(request('10.1.2.3', { 'cf-connecting-ip': 'nonsense' })), '10.1.2.3');
  const home = address => clientIp(request('10.1.2.3', { 'cf-connecting-ip': address }));
  assert.equal(home('2001:db8:1:2::5'), home('2001:db8:1:2:aaaa:bbbb:cccc:dddd'));
  assert.notEqual(home('2001:db8:1:2::5'), home('2001:db8:1:3::5'));
});

test('one visitor reaching the limit does not stop the next', () => {
  const limit = limitRequests({ max: 2, windowMs: 60000, extra: { success: false } });
  const send = address => {
    let status = 200, body;
    const res = { set() {}, status(code) { status = code; return this; }, json(value) { body = value; } };
    limit(request('10.0.0.1', { 'cf-connecting-ip': address }), res, () => {});
    return { status, body };
  };
  assert.deepEqual([send('198.51.100.1'), send('198.51.100.1'), send('198.51.100.1'), send('198.51.100.2')].map(r => r.status), [200, 200, 429, 200]);
  assert.match(send('198.51.100.1').body.message, /try again in 1 minute\.$/);
});

test('limits end after their time', t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1000 });
  const limiter = createLimiter({ max: 1, windowMs: 500 });
  limiter.add('a'); assert(limiter.blocked('a'));
  t.mock.timers.tick(501); assert(!limiter.blocked('a'));
});

test('eight wrong passwords stop one place, a hundred stop guessing from many', () => {
  const from = (address, account) => passwordGuard(request('10.0.0.1', { 'cf-connecting-ip': address }), account);
  tries(from('198.51.100.1', 'owner'), 7); assert.equal(from('198.51.100.1', 'owner').waitMs(), 0);
  tries(from('198.51.100.1', 'owner'), 1); assert(from('198.51.100.1', 'owner').waitMs() > 0);
  assert.equal(from('198.51.100.2', 'owner').waitMs(), 0);
  for (let i = 0; i < 92; i++) tries(from('192.0.2.' + i, 'owner'), 1);
  assert(from('198.51.100.3', 'owner').waitMs() > 0);
  tries(from('198.51.100.4', 'buyer'), 7); from('198.51.100.4', 'buyer').passed();
  tries(from('198.51.100.4', 'buyer'), 7); assert.equal(from('198.51.100.4', 'buyer').waitMs(), 0);
});

test('review pictures are shrunk, saved ones kept, anything else refused', async () => {
  const big = 'data:image/png;base64,' + (await sharp({ create: { width: 2400, height: 1200, channels: 3, background: '#336633' } }).png().toBuffer()).toString('base64');
  const [small] = await cleanReviewPictures([big]);
  const size = await sharp(Buffer.from(small.split(',')[1], 'base64')).metadata();
  assert.deepEqual([size.format, size.width, size.height], ['jpeg', 1000, 500]);
  assert.deepEqual(await cleanReviewPictures([small], [small]), [small]);
  for (const bad of [['data:image/png;base64,AAAA'], ['data:image/svg+xml;base64,PHN2Zz4='], ['https://example.invalid/a.png'], Array(5).fill(big)]) {
    await assert.rejects(cleanReviewPictures(bad), PictureError);
  }
});
