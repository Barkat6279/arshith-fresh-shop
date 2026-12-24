(async () => {
  const r = await fetch("http://127.0.0.1:5000/api/products");
  const j = await r.json();
  const list = Array.isArray(j) ? j : j.products || [];
  const p0 = list[0];
  console.log(
    JSON.stringify(
      {
        count: list.length,
        first: p0 && {
          id: p0._id,
          name: p0.name,
          keys: Object.keys(p0).slice(0, 12),
        },
      },
      null,
      2,
    ),
  );
})();
