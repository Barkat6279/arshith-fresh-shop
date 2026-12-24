(async () => {
  const base = "http://127.0.0.1:5000";
  const login = await (
    await fetch(base + "/api/users/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "local_admin@test.local",
        password: "AdminTest123!",
      }),
    })
  ).json();
  const aauth = {
    "Content-Type": "application/json",
    Authorization: "Bearer " + (login.token || ""),
  };
  const products = await (await fetch(base + "/api/products")).json();
  const list = Array.isArray(products) ? products : products.products;
  const p = list[0];
  const addr = {
    address: "Test Street 1",
    apartment: "",
    city: "Bangalore",
    state: "Karnataka",
    postalCode: "560076",
    country: "India",
  };
  const r = await fetch(base + "/api/orders", {
    method: "POST",
    headers: aauth,
    body: JSON.stringify({
      customerName: "Q7",
      customerEmail: "q7@test.local",
      customerPhone: "9800000000",
      orderItems: [{ product: p._id, name: p.name, qty: 1, price: p.price }],
      shippingAddress: addr,
      paymentMethod: "Razorpay Secure",
      totalPrice: p.price,
    }),
  });
  const j = await r.json();
  console.log(
    "orderCreate:",
    r.status,
    j._id || JSON.stringify(j).slice(0, 150),
  );
  if (j._id) {
    const email = "qasec7" + Date.now() + "@test.local";
    await fetch(base + "/api/users/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Q7c", email, password: "Test1234!" }),
    });
    const l2 = await (
      await fetch(base + "/api/users/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: "Test1234!" }),
      })
    ).json();
    const custAuth = { Authorization: "Bearer " + l2.token };
    console.log(
      "unauthRead:",
      (await fetch(base + "/api/orders/" + j._id)).status,
    );
    console.log(
      "unauthStatusUpdate:",
      (
        await fetch(base + "/api/orders/" + j._id + "/status", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "Delivered", isPaid: true }),
        })
      ).status,
    );
    console.log(
      "otherCustomerRead:",
      (await fetch(base + "/api/orders/" + j._id, { headers: custAuth }))
        .status,
    );
    console.log(
      "otherCustomerStatusUpdate:",
      (
        await fetch(base + "/api/orders/" + j._id + "/status", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + l2.token,
          },
          body: JSON.stringify({ status: "Delivered" }),
        })
      ).status,
    );
    console.log(
      "customerPostNewOrder:",
      (
        await fetch(base + "/api/orders", {
          method: "POST",
          headers: custAuth,
          body: JSON.stringify({
            orderItems: [{ product: p._id, qty: 1 }],
            shippingAddress: addr,
          }),
        })
      ).status,
    );
    console.log(
      "adminReadOwn:",
      (await fetch(base + "/api/orders/" + j._id, { headers: aauth })).status,
    );
    const su = await fetch(base + "/api/orders/" + j._id + "/status", {
      method: "PUT",
      headers: aauth,
      body: JSON.stringify({ status: "Confirmed" }),
    });
    console.log("adminStatusUpdate:", su.status);
  }
})();
