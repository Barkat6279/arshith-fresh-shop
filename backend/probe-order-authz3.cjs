(async () => {
  const base = "http://127.0.0.1:5000";
  // Customer-side probes (no admin)
  const email = "qasec5" + Date.now() + "@test.local";
  await fetch(base + "/api/users/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "QA Sec5", email, password: "Test1234!" }),
  });
  const login = await (
    await fetch(base + "/api/users/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: "Test1234!" }),
    })
  ).json();
  const auth = { Authorization: "Bearer " + (login.token || "") };
  const out = {};
  // Customer POST to orders -> should be 403 ADMIN_REQUIRED (orders are created
  // via verified payment reconciliation, not raw POSTs — by design)
  const products = await (await fetch(base + "/api/products")).json();
  const list = Array.isArray(products) ? products : products.products;
  const p = list[0];
  const addr = {
    fullName: "Q5",
    phone: "9800000000",
    addressLine: "T1",
    city: "Bangalore",
    state: "Karnataka",
    postalCode: "560076",
  };
  const post = await fetch(base + "/api/orders", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + login.token,
    },
    body: JSON.stringify({
      orderItems: [{ product: p._id, qty: 1, price: p.price }],
      shippingAddress: addr,
      paymentMethod: "Razorpay Secure",
    }),
  });
  out.customerPostOrder = post.status; // expect 403 ADMIN_REQUIRED
  // Customer status-update attempt -> also blocked by same gate
  out.customerStatusUpdate = (
    await fetch(base + "/api/orders/000000000000000000000000/status", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + login.token,
      },
      body: JSON.stringify({ status: "Delivered" }),
    })
  ).status;
  // Customer reads own history -> 200 + empty
  const hist = await (
    await fetch(base + "/api/orders", { headers: auth })
  ).json();
  out.customerHistory = Array.isArray(hist) ? hist.length : hist;
  // Admin flow: create admin user directly in DB, then create order via admin API
  const { MongoClient } = require("mongodb");
  const mc = new MongoClient(
    "mongodb://127.0.0.1:27017/arshith_fresh_localtest",
  );
  await mc.connect();
  const bcrypt = require("bcryptjs");
  const hash = await bcrypt.hash("AdminTest123!", 10);
  await mc
    .db("arshith_fresh_localtest")
    .collection("users")
    .updateOne(
      { email: "local_admin@test.local" },
      {
        $set: {
          name: "Local Admin",
          email: "local_admin@test.local",
          password: hash,
          role: "admin",
        },
      },
      { upsert: true },
    );
  await mc.close();
  const alogin = await (
    await fetch(base + "/api/users/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "local_admin@test.local",
        password: "AdminTest123!",
      }),
    })
  ).json();
  out.adminLogin = !!alogin.token;
  const aauth = {
    "Content-Type": "application/json",
    Authorization: "Bearer " + (alogin.token || ""),
  };
  // Admin POST isPaid attempt -> 400 (payment state only via reconciliation)
  out.adminIsPaidAttempt = (
    await fetch(base + "/api/orders", {
      method: "POST",
      headers: aauth,
      body: JSON.stringify({
        isPaid: true,
        orderItems: [{ product: p._id, qty: 1 }],
        shippingAddress: addr,
      }),
    })
  ).status;
  // Admin legitimate order create (no isPaid field)
  const aorder = await fetch(base + "/api/orders", {
    method: "POST",
    headers: aauth,
    body: JSON.stringify({
      customerName: "QA Admin Order",
      customerEmail: email,
      customerPhone: "9800000000",
      orderItems: [{ product: p._id, name: p.name, qty: 1, price: p.price }],
      shippingAddress: addr,
      paymentMethod: "Razorpay Secure",
      totalPrice: p.price,
    }),
  });
  const ajson = await aorder.json();
  out.adminOrderCreate = aorder.status;
  out.adminOrderId = ajson._id;
  if (ajson._id) {
    // Customer cannot read admin-created order belonging to someone else? (order.user unset = guest)
    out.customerReadGuestOrder = (
      await fetch(base + "/api/orders/" + ajson._id, { headers: auth })
    ).status;
    // Admin can read it
    out.adminReadOwn = (
      await fetch(base + "/api/orders/" + ajson._id, { headers: aauth })
    ).status;
    // Admin status update allowed
    out.adminStatusUpdate = (
      await fetch(base + "/api/orders/" + ajson._id + "/status", {
        method: "PUT",
        headers: aauth,
        body: JSON.stringify({ status: "Confirmed" }),
      })
    ).status;
  }
  console.log(JSON.stringify(out, null, 2));
})();
