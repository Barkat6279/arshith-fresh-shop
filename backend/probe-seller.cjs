(async () => {
  const base = "http://127.0.0.1:5000";
  const out = {};
  // Seller application endpoint probe (isolated DB)
  const payload = {
    fullName: "QA Seller Test",
    email: "qaseller" + Date.now() + "@test.local",
    phone: "9800000001",
    businessName: "QA Test Enterprises",
    city: "Bangalore",
    pincode: "560076",
    category: "Oils & Natural Extracts",
    message: "Isolated E2E test submission — automated QA, no real seller.",
  };
  // Discover route first
  const candidates = [
    "/api/sellers",
    "/api/seller",
    "/api/seller-applications",
    "/api/partners",
  ];
  for (const ep of candidates) {
    const r = await fetch(base + ep, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    out[ep] = r.status;
    if (r.status !== 404) {
      out[ep + "Body"] = await r.json().catch(() => ({}));
      break;
    }
  }
  console.log(JSON.stringify(out, null, 2));
})();
