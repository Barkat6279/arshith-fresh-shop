const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const { connectTestDatabase } = require('./localMongo');

test('customer, admin and public catalog share one isolated database', async t => {
  const db = await connectTestDatabase('store_integration');
  process.env.SESSION_SECRET = crypto.randomBytes(48).toString('hex');
  process.env.PUBLIC_SITE_URL = 'https://store.example.invalid';
  process.env.EMAIL_USER = 'test@example.invalid';
  process.env.EMAIL_PASS = 'fixture';
  let recovery;
  t.mock.method(require('nodemailer'), 'createTransport', () => ({
    sendMail: async mail => { recovery = /password code/.test(mail.subject) ? /code is (\d{6})\./.exec(mail.text)[1] : recovery; }
  }));
  t.mock.method(require('../../utils/notificationService'), 'sendAdminEventAlert', async () => {});
  const app = express();
  app.use(express.json());
  for (const name of ['user','order','collection','product']) {
    app.use('/api/' + name + 's', require('../../routes/' + name + 'Routes'));
  }
  app.use('/api/analytics',require('../../routes/analyticsRoutes'));
  const server = await new Promise(ok => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  t.after(async () => { await new Promise(ok => server.close(ok)); await db.disconnect(); });
  const api = async (path, status, token, method = 'GET', body) => {
    const headers = {};
    if (token) headers.Authorization = 'Bearer ' + token;
    if (body) headers['Content-Type'] = 'application/json';
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path,
      { method, headers, body: body && JSON.stringify(body) });
    assert.equal(response.status, status, method + ' ' + path.split('/').slice(0,2).join('/'));
    if (status !== 204) return response.json();
  };
  const { User, Order, Product } = db.models;
  const password = crypto.randomBytes(16).toString('hex');
  const hash = await bcrypt.hash(password, 4);
  const create = (username, extra) => User.create({ username, name: username, email: username+'@example.invalid',
    password: hash, emailVerified: true, ...extra });
  const customer = await create('buyer');
  const other = await create('other');
  const manager = await create('manager', {role:'admin'});
  const login = (email, status = 200) => api('users/login',status,null,'POST',{email,password});
  const c = (await login(customer.email)).token;
  const a = (await login(manager.username)).token;

  await t.test('credential validation, account restrictions and service failures', async () => {
    for (const body of [undefined, {}, {email:{},password}, {email:customer.email,password:[]}]) {
      await api('users/login',400,null,'POST',body);
    }
    await api('users/login',401,null,'POST',{email:customer.email,password:'incorrect'});
    await login((await create('blocked',{disabled:true})).email,403);
    await login((await create('pending',{emailVerified:false})).email,403);
    await api('users/session',401);
    await api('users/session',401,'invalid');
    const find = t.mock.method(User,'findById',async () => { throw Error('private database failure detail'); });
    try {
      const result = await api('users/session',503,c);
      assert.equal(result.code,'SERVICE_UNAVAILABLE');
      assert(!JSON.stringify(result).includes('private'));
    } finally { find.mock.restore(); }
    assert.equal((await api('users/session',200,c)).role,'customer');
  });

  await t.test('profile ownership, order ownership, protected admin reads and writes', async () => {
    await Order.collection.insertMany([{user:other._id,customerEmail:customer.email},{user:customer._id}]);
    const profile = await api('users/profile/'+customer.id,200,c);
    assert.equal(profile.user._id,customer.id);
    assert.equal(profile.orders.length,1);
    assert.equal(profile.orders[0].user,customer.id);
    assert.equal((await api('orders',200,c)).length,1);
    assert.equal((await api('orders',200,a)).length,2);
    await api('users/profile/'+other.id,403,c);
    await api('users/profile/'+other.id,403,c,'PUT',{name:'blocked'});
    await api('analytics/summary',401);
    await api('analytics/summary',403,c);
    assert.equal((await api('analytics/summary',200,a)).kpis.totalOrders,2);
    await api('users/session/admin',403,c);
    await api('users',403,c);
    await api('users/bulk-role',403,c,'PUT',{ids:[customer.id],role:'admin'});
    assert.equal((await api('users/session/admin',200,a)).role,'admin');
    const accounts = await api('users',200,a);
    assert(accounts.every(u => !('password' in u || 'resetPasswordToken' in u || 'sessionVersion' in u)));
  });

  await t.test('categories, literal searches, priority order, exact details and persisted admin changes', async () => {
    await api('collections',403,c,'POST',{title:'Test Oils'});
    const category = await api('collections',201,a,'POST',{title:'Test Oils',subcategories:['Test']});
    assert.equal((await api('collections',200))[0]._id,category._id);
    assert.equal((await api('collections/'+category._id,200)).title,'Test Oils');
    await api('collections/invalid',400);
    const item = {name:'Fixture [1]',handle:'fixture-one',category:category.title,price:40,originalPrice:55,
      countInStock:2,description:'Test batch',images:[{url:'/assets/images/test.jpg'}],
      variants:[{key:'small',unit:'100 g',price:20,countInStock:1}]};
    const p = await Product.create(item);
    await Product.create({name:'Test Groundnut Oil',price:30,category:'Other'});
    assert.equal((await api('products',200))[0].name,'Test Groundnut Oil');
    for (const query of ['?keyword=%5B1%5D','?category=Test%20Oils','?keyword=batch']) {
      assert.deepEqual((await api('products'+query,200)).map(x => x._id),[p.id]);
    }
    await api('products?category=a&category=b',400);
    await api('products/fixture',404);
    await api('products/'+p.id,401,null,'PATCH',{price:10});
    await api('products/'+p.id,403,c,'PATCH',{price:10});
    await api('products/'+p.id,400,a,'PATCH',{price:-1});
    await api('products/'+p.id,200,a,'PATCH',{price:37,countInStock:0});
    for (const key of [p.id,item.handle]) {
      const actual = await api('products/'+key,200);
      assert.equal(actual._id,p.id);
      assert.equal(actual.price,37);
      assert.equal(actual.originalPrice,55);
      assert.equal(actual.countInStock,0);
      assert.equal(actual.variants[0].price,20);
      assert.equal(actual.image,item.images[0].url);
    }
    assert.equal((await api('products?keyword=batch',200))[0].price,37);
    await api('products/bulk-status',200,a,'PUT',{ids:[p.id],status:'Archived'});
    assert.equal((await Product.findById(p.id)).status,'archived');
  });

  await t.test('dashboard gets every order in a short form, only for admins', async () => {
    await Order.collection.deleteMany({});
    const product = await Product.findOne() || await Product.create({name:'Report rice',price:50,category:'Rice'});
    await Order.collection.insertMany([
      ...Array.from({length:450},(_,i) => ({user:customer._id,customerName:'Buyer '+i%7,customerEmail:'b'+i%7+'@example.invalid',status:i%5 ? 'Placed' : 'Cancelled',
        isPaid:true,totalPrice:100,discountPrice:1,couponCode:i%2 ? 'TEN' : '',createdAt:new Date(2026,0,1+i%30),razorpaySignature:'private-signature',
        shippingAddress:{address:'private address',city:'Bengaluru',postalCode:'560001'},orderItems:[{product:product._id,name:product.name,qty:2,price:50}]})),
      {status:'Delivered',totalPrice:20,orderItems:null}
    ]);
    const full = await api('orders',200,a), text = JSON.stringify(await api('orders?view=report',200,a)), short = JSON.parse(text);
    assert.equal(full.length,451);
    assert.deepEqual(short.map(o => o._id),full.map(o => o._id));
    for (const field of ['customerName','customerEmail','status','isPaid','paymentStatus','paymentMethod','totalPrice','discountPrice','couponCode','createdAt']) {
      assert.deepEqual(short.map(o => o[field]),full.map(o => o[field]),field);
    }
    assert(!text.includes('private'));
    // Customers still see only their own orders, whichever form they ask for.
    await Order.collection.insertOne({user:other._id,status:'Placed'});
    assert((await api('orders?view=report',200,c)).every(o => o.user === customer.id));
    await api('orders?view=report',401);
    const { kpis, charts, customers, coupons } = await api('analytics/summary',200,a);
    assert.deepEqual(kpis,{totalRevenue:36020,totalOrders:452,activeOrders:361,cancelledOrders:90,deliveredOrders:1,deliveryRate:0,aov:99.78,totalUnitsSold:720,totalDiscount:360});
    assert.equal(charts.timeline.reduce((sum,row) => sum+row.orders,0),450);
    assert.equal(customers.total,await User.countDocuments());
    assert.deepEqual(coupons.topCoupons,[{code:'TEN',count:225}]);
  });

  await t.test('role changes, logout and one-use password reset invalidate old sessions', async () => {
    const target = (await login(other.email)).token;
    await api('users/bulk-role',200,a,'PUT',{ids:[other.id],role:'admin'});
    await api('users/session',401,target);
    const promoted = (await login(other.email)).token;
    await api('users/session/admin',200,promoted);
    await api('users/bulk-role',200,a,'PUT',{ids:[other.id],role:'customer'});
    await api('users/session/admin',401,promoted);
    await api('users/logout',204,a,'POST',{});
    await api('users/session',401,a);
    await api('users/forgot-password',200,null,'POST',{email:customer.email});
    assert.ok(recovery);
    const body = {email:customer.email,code:recovery,password:'New#1' + crypto.randomBytes(12).toString('hex')};
    await api('users/reset-password',200,null,'POST',body);
    await api('users/reset-password',400,null,'POST',body);
    await api('users/session',401,c);
    await login(customer.email,401);
    await api('users/login',200,null,'POST',{email:customer.email,...body});
  });
});
