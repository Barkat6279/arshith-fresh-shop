(async () => {
  const base = "http://127.0.0.1:5000";
  const email = "qasec" + Date.now() + "@test.local";
  await fetch(base + "/api/users/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "QA Sec", email, password: "Test1234!" }),
  });
  const login = await (
    await fetch(base + "/api/users/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: "Test1234!" }),
    })
  ).json();
  const auth = {
    "Content-Type": "application/json",
    Authorization: "Bearer " + (login.token || ""),
  };
  const out = {};
  // Create a real isolated order first (COD is rejected, Razorpay method accepted for order record)
  const products = await (await fetch(base + "/api/products")).json();
  const list = Array.isArray(products) ? products : products.products;
  const p = list[0];
  const orderRes = await fetch(base + "/api/orders", {
    method: "POST",
    headers: auth,
    body: JSON.stringify({
      customerName: "QA Sec",
      customerEmail: email,
      customerPhone: "9800000000",
      orderItems: [{ product: p._id, name: p.name, qty: 1, price: p.price }],
      shippingAddress: {
        fullName: "QA Sec",
        phone: "9800000000",
        pincode: "560076",
        addressLine: "Test Street",
        city: "Bangalore",
        state: "Karnataka",
      },
      paymentMethod: "Razorpay Secure",
      totalPrice: p.price * 1,
    }),
  });
  const order = await orderRes.json();
  out.orderCreated = orderRes.status;
  out.orderId = order._id;
  // Probe: put status update WITHOUT any auth (the vulnerable legacy pattern)
  const noAuthStatus = await fetch(
    base + "/api/orders/" + order._id + "/status",
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "Delivered", isPaid: true }),
    },
  );
  out.unauthenticatedStatusUpdate = noAuthStatus.status;
  // Probe: unauthenticated detail read
  const noAuthDetail = await fetch(base + "/api/orders/" + order._id);
  out.unauthenticatedOrderRead = noAuthDetail.status;
  // Probe: order-scoped access WITH auth but different (non-owner) user
  const email2 = "qasec2" + Date.now() + "@test.local";
  await fetch(base + "/api/users/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "QA Sec2",
      email: email2,
      password: "Test1234!",
    }),
  });
  const login2 = await (
    await fetch(base + "/api/users/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email2, password: "Test1234!" }),
    })
  ).json();
  const otherAuth = { Authorization: "Bearer " + (login2.token || "") };
  out.otherUserOrderRead = (
    await fetch(base + "/api/orders/" + order._id, { headers: otherAuth })
  ).status;
  out.otherUserStatusUpdate = (
    await fetch(base + "/api/orders/" + order._id + "/status", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + (login2.token || ""),
      },
      body: JSON.stringify({ status: "Delivered" }),
    })
  ).status;
  // Confirm DB state not tampered
  const mine = await (
    await fetch(base + "/api/orders", { headers: auth })
  ).json();
  out.myOrderStatusAfterProbes = (
    mine.find((o) => o._id === order._id) || {}
  ).status;
  console.log(JSON.stringify(out, null, 2));
})();
