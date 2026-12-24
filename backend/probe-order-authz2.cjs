(async () => {
  const base = "http://127.0.0.1:5000";
  const email = "qasec3" + Date.now() + "@test.local";
  await fetch(base + "/api/users/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "QA Sec3", email, password: "Test1234!" }),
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
  const products = await (await fetch(base + "/api/products")).json();
  const list = Array.isArray(products) ? products : products.products;
  const p = list[0];
  // Correct Bangalore address with required field names
  const addr = {
    fullName: "QA Sec3",
    phone: "9800000000",
    addressLine: "Test Street 1",
    city: "Bangalore",
    state: "Karnataka",
    postalCode: "560076",
  };
  const res = await fetch(base + "/api/orders", {
    method: "POST",
    headers: auth,
    body: JSON.stringify({
      customerName: "QA Sec3",
      customerEmail: email,
      customerPhone: "9800000000",
      orderItems: [{ product: p._id, name: p.name, qty: 1, price: p.price }],
      shippingAddress: addr,
      paymentMethod: "Razorpay Secure",
      totalPrice: p.price,
    }),
  });
  const order = await res.json();
  const out = {
    orderCreated: res.status,
    orderId: order._id,
    msg: order.message,
  };
  if (out.orderCreated === 201) {
    // ownership probes
    out.unauthStatusUpdate = (
      await fetch(base + "/api/orders/" + order._id + "/status", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "Delivered", isPaid: true }),
      })
    ).status;
    out.unauthRead = (await fetch(base + "/api/orders/" + order._id)).status;
    const email2 = "qasec4" + Date.now() + "@test.local";
    await fetch(base + "/api/users/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Q4",
        email: email2,
        password: "Test1234!",
      }),
    });
    const l2 = await (
      await fetch(base + "/api/users/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email2, password: "Test1234!" }),
      })
    ).json();
    out.otherRead = (
      await fetch(base + "/api/orders/" + order._id, {
        headers: { Authorization: "Bearer " + l2.token },
      })
    ).status;
    out.otherStatusUpdate = (
      await fetch(base + "/api/orders/" + order._id + "/status", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + l2.token,
        },
        body: JSON.stringify({ status: "Delivered" }),
      })
    ).status;
    const mine = await (
      await fetch(base + "/api/orders", { headers: auth })
    ).json();
    out.statusAfterProbes = (
      mine.find((o) => o._id === order._id) || {}
    ).status;
    // history count for owner
    out.myHistoryCount = mine.length;
  }
  console.log(JSON.stringify(out, null, 2));
})();
