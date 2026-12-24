(async () => {
  const base = "http://127.0.0.1:5000";
  const email = "qajourney" + Date.now() + "@test.local";
  const reg = await (
    await fetch(base + "/api/users/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "QA Route Probe",
        email,
        password: "Test1234!",
      }),
    })
  ).json();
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
  const probes = {};
  probes.noAuthOrders = (await fetch(base + "/api/orders")).status;
  probes.withAuthOrders = (
    await fetch(base + "/api/orders", { headers: auth })
  ).status;
  probes.otherUserProfile = login.user
    ? (
        await fetch(base + "/api/users/profile/000000000000000000000000", {
          headers: auth,
        })
      ).status
    : "n/a";
  const products = await (await fetch(base + "/api/products")).json();
  const list = Array.isArray(products) ? products : products.products;
  probes.orderNoItems = (
    await fetch(base + "/api/orders", {
      method: "POST",
      headers: auth,
      body: JSON.stringify({}),
    })
  ).status;
  probes.orderForgedPrice = (
    await fetch(base + "/api/orders", {
      method: "POST",
      headers: auth,
      body: JSON.stringify({
        items: [{ productId: list[0]._id, qty: 1, price: 1 }],
        address: {
          fullName: "T",
          phone: "9800000000",
          pincode: "560076",
          addressLine: "x",
          city: "B",
          state: "K",
        },
      }),
    })
  ).status;
  console.log(
    JSON.stringify(
      { email, registerStatus: reg.message || "ok", probes },
      null,
      2,
    ),
  );
})();
