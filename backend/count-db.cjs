a(async () => {
  const { MongoClient } = require("mongodb");
  const c = new MongoClient(
    "mongodb://127.0.0.1:27017/arshith_fresh_localtest",
  );
  await c.connect();
  const db = c.db("arshith_fresh_localtest");
  const counts = {};
  for (const name of [
    "products",
    "users",
    "coupons",
    "reviews",
    "banners",
    "deliverysettings",
    "orders",
  ]) {
    counts[name] = await db.collection(name).countDocuments();
  }
  const p = await db.collection("products").findOne();
  console.log(
    JSON.stringify(
      {
        counts,
        sample: p && {
          id: p._id,
          name: p.name,
          slug: p.slug,
          keys: Object.keys(p).slice(0, 14),
        },
      },
      null,
      2,
    ),
  );
  await c.close();
})();
