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
    fullName: "Q6",
    phone: "9800000000",
    addressLine: "T1",
    city: "Bangalore",
    state: "Karnataka",
    postalCode: "560076",
  };
  // try orderItems with `product` field
  let r = await fetch(base + "/api/orders", {
    method: "POST",
    headers: aauth,
    body: JSON.stringify({
      customerName: "Q6",
      customerEmail: "q6@test.local",
      customerPhone: "9800000000",
      orderItems: [{ product: p._id, name: p.name, qty: 1, price: p.price }],
      shippingAddress: addr,
      paymentMethod: "Razorpay Secure",
      totalPrice: p.price,
    }),
  });
  let j = await r.json();
  console.log(
    "variantA(product key):",
    r.status,
    JSON.stringify(j).slice(0, 200),
  );
  if (r.status !== 201) {
    r = await fetch(base + "/api/orders", {
      method: "POST",
      headers: aauth,
      body: JSON.stringify({
        customerName: "Q6",
        customerEmail: "q6@test.local",
        customerPhone: "9800000000",
        orderItems: [{ name: p.name, qty: 1, price: p.price }],
        shippingAddress: addr,
        paymentMethod: "Razorpay Secure",
        totalPrice: p.price,
      }),
    });
    j = await r.json();
    console.log(
      "variantB(name only):",
      r.status,
      JSON.stringify(j).slice(0, 200),
    );
  }
})();
