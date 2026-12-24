(() => {
  'use strict';

  const A = window.AdminMobile;
  const report = location.pathname.endsWith('/analytics.html');
  const periodNames = {today:'Today','7d':'7 days','30d':'30 days',all:'All time'};
  const stages = [['todo','To do','#2b7fc7'],['unpaid','Unpaid','#eda320'],['dispatched','Dispatched','#7a5bc7'],['delivered','Delivered','#0f7139'],['cancelled','Cancelled','#c8453c']];
  const html = A.escapeHtml, money = A.formatMoney;
  const customer = order => order.customerName || order.user?.name || A.unavailable;
  const items = order => Array.isArray(order.orderItems) ? order.orderItems : [];
  const qty = item => A.number(item.qty ?? item.quantity) ?? 0;
  const amount = order => A.number(order.totalPrice) ?? 0;
  const dateShort = {day:'numeric',month:'short'};
  const dateTime = {...dateShort,year:'numeric',hour:'numeric',minute:'2-digit'};
  const day = 86400000;
  const keyDate = key => Date.parse(key + 'T00:00:00Z');
  const shiftDate = (key, days) => new Date(keyDate(key) + days * day).toISOString().slice(0,10);
  let rawOrders = null, products = null, collections = null, customers = null, coupons = null;
  let period = 'all', metric = 'revenue', selectedBucket = null, busy = false, model;
  let mobile, status, main;
  const charts = new Map();

  function catalogueMetrics(paid) {
    const byId = new Map(products.filter(product => product._id).map(product => [String(product._id),product]));
    const byName = new Map(products.filter(product => product.name).map(product => [product.name,product]));
    const productTotals = new Map(), categoryTotals = new Map();
    for (const order of paid) for (const item of items(order)) {
      const name = item.name || item.title || A.unavailable;
      const identifiers = [item.product?._id || item.product, item.productId?._id || item.productId].filter(Boolean);
      const product = identifiers.map(id => byId.get(String(id))).find(Boolean) || byName.get(name);
      const categories = product?.category;
      const rawCategory = typeof categories === 'object' ? categories?.name || categories?.title : categories;
      const category = String(rawCategory || 'Uncategorised').trim().replace(/\s+/g,' ');
      const categoryKey = category.toLowerCase().replace(/&|\band\b/g,'and').replace(/\s+/g,'');
      const key = String(product?._id || identifiers[0] || name);
      if (!productTotals.has(key)) productTotals.set(key,{name:product?.name || name, image:A.photoUrl(product) || item.image, product, revenue:0, units:0});
      if (!categoryTotals.has(categoryKey)) categoryTotals.set(categoryKey,{name:category,revenue:0});
      const value = (A.number(item.price) ?? 0) * qty(item);
      productTotals.get(key).revenue += value;
      productTotals.get(key).units += qty(item);
      categoryTotals.get(categoryKey).revenue += value;
    }
    const ranking = map => [...map.values()].sort((first,second) => second.revenue-first.revenue || first.name.localeCompare(second.name));
    return { sellers:ranking(productTotals), categories:ranking(categoryTotals) };
  }
  function customerAndCouponMetrics(sales) {
    const buyers = new Map(), used = new Map();
    for (const sale of sales) {
      const email = sale.customerEmail || sale.user?.email;
      const key = sale.user?._id || sale.user || email || sale.customerPhone;
      if (key) {
        if (!buyers.has(key)) buyers.set(key,{name:customer(sale),email,orders:0,spent:0});
        const buyer = buyers.get(key);
        buyer.orders++;
        buyer.spent += amount(sale);
      }
      if (sale.couponCode) used.set(sale.couponCode,(used.get(sale.couponCode) || 0)+1);
    }
    return {
      buyers:[...buyers.values()].sort((a,b) => b.spent-a.spent).slice(0,5),
      used:[...used].sort((a,b) => b[1]-a[1]).slice(0,6)
    };
  }
  function computeTimeline(orders, sales, start, today) {
    const dateKeys = orders.map(order => A.dayKey(order.createdAt)).filter(Boolean).sort();
    const first = start || dateKeys[0] || today;
    const last = period === 'all' && dateKeys.at(-1) > today ? dateKeys.at(-1) : today;
    if (first > last) return [];
    const span = Math.round((keyDate(last)-keyDate(first))/day)+1;
    const monthly = span > 56;
    const monthIndex = value => +value.slice(0,4)*12 + +value.slice(5,7)-1;
    const startMonth = monthIndex(first);
    const monthStep = Math.ceil((monthIndex(last)-startMonth+1)/7);
    const step = span <= 7 ? 1 : Math.max(7,Math.ceil(span/7));
    const key = value => monthly ? Math.floor((monthIndex(value)-startMonth)/monthStep) :
      Math.floor((keyDate(value)-keyDate(first))/day/step);
    const buckets = Array.from({length:key(last)+1},(_,index) => {
      const startDate = monthly ? new Date(Date.UTC(Math.floor((startMonth+index*monthStep)/12),(startMonth+index*monthStep)%12,1)) : new Date(keyDate(first)+index*step*day);
      const endDate = monthly ? new Date(Date.UTC(startDate.getUTCFullYear(),startDate.getUTCMonth()+monthStep,0)) : new Date(+startDate+(step-1)*day);
      const label = A.formatDate(startDate,monthly ? {month:'short',year:'2-digit'} : dateShort);
      const end = A.formatDate(new Date(Math.min(+endDate,keyDate(last))), monthly ? {month:'short',year:'2-digit'} : dateShort);
      return {label, range:label === end ? label : label + ' – ' + end, revenue:0, orders:0, paid:0};
    });
    for (const order of sales) {
      const date = A.dayKey(order.createdAt);
      if (date && buckets[key(date)]) { buckets[key(date)].paid++; buckets[key(date)].orders++; buckets[key(date)].revenue += amount(order); }
    }
    return buckets;
  }
  function computeKPIs() {
    const today = A.dayKey(new Date());
    const start = period === 'all' ? '' : shiftDate(today,{today:0,'7d':-6,'30d':-29}[period]);
    const orders = start ? rawOrders.filter(order => {
      const date = A.dayKey(order.createdAt);
      return date >= start && date <= today;
    }) : rawOrders;
    const sales = orders.filter(A.isSale);
    const revenue = sales.reduce((total,order) => total + amount(order),0);
    const waiting = orders.filter(order => !A.isPaid(order) && A.orderStage(order) !== 'cancelled').reduce((total,order) => total + amount(order),0);
    const knownInventory = products.filter(product => A.stock(product) !== null && A.number(product.price) !== null);
    const stockValue = knownInventory.length || !products.length ? knownInventory.reduce((total,product) => total + A.stock(product)*Number(product.price),0) : null;
    return {
      orders, sales, revenue, waiting, average:sales.length ? revenue/sales.length : 0, stockValue, productCount:products.length,
      counts:A.countStages(orders), current:A.countStages(rawOrders), cod:orders.filter(A.isCOD).length,
      online:orders.filter(order => order.paymentMethod && !A.isCOD(order)).length,
      timeline:computeTimeline(orders,sales,start,today),
      recent:[...orders].sort((a,b) => (Date.parse(b.createdAt) || 0)-(Date.parse(a.createdAt) || 0)),
      discount:sales.reduce((total,order) => total + (A.number(order.discountPrice) || 0),0),
      ...catalogueMetrics(sales),
      ...customerAndCouponMetrics(sales)
    };
  }
  function periodControl() {
    return '<div class="am-period" role="group" aria-label="Sales period">' + Object.entries(periodNames).map(([key,label]) =>
      '<button type="button" data-period="' + key + '" aria-pressed="' + (key === period) + '">' + label + '</button>').join('') + '</div>';
  }
  function salesChart() {
    const series = model.timeline;
    const selected = selectedBucket === null ? series.length-1 : selectedBucket;
    const point = series[selected];
    const maximum = Math.max(0,...series.map(bucket => bucket[metric]));
    const step = maximum < 4 ? 1 : Math.ceil(maximum/3/Math.pow(10,Math.floor(Math.log10(maximum/3))))*Math.pow(10,Math.floor(Math.log10(maximum/3)));
    const ceiling = 3*step;
    const format = value => metric === 'orders' ? value : value >= 1000 ? '₹' + +(value/1000).toFixed(1) + 'k' : money(value);
    const caption = point ? '<strong>' + (metric === 'revenue' ? money(point.revenue) : point.orders + (point.orders === 1 ? ' paid order' : ' paid orders')) +
      '</strong><span class="am-muted">' + point.range + (metric === 'revenue' ? ' · ' + point.paid + (point.paid === 1 ? ' paid order' : ' paid orders') : '') + '</span>' : 'No dated orders in this period.';
    return '<div class="am-row am-card-title"><h2>Sales</h2><div class="am-sales-switch" role="group" aria-label="Sales chart metric">' +
      ['revenue','orders'].map(name => '<button type="button" data-metric="' + name + '" aria-pressed="' + (name === metric) + '">' + (name === 'revenue' ? 'Revenue' : 'Orders') + '</button>').join('') +
      '</div></div><div class="am-sale-summary" aria-live="polite">' + caption + '</div>' + (series.length ? '<div class="am-plot"><div class="am-plot-axis" aria-hidden="true">' +
      [3,2,1,0].map(multiplier => '<span>' + (multiplier ? format(step*multiplier) : '0') + '</span>').join('') + '</div><div class="am-plot-data"><div class="am-plot-bars">' +
      series.map((bucket,index) => '<button type="button" data-bucket="' + index + '" aria-pressed="' + (index === selected) + '" aria-label="' +
        html(bucket.range + ', ' + (metric === 'orders' ? bucket.orders + ' paid orders' : money(bucket.revenue))) + '"><i style="height:' +
        Math.max(1,Math.min(100,bucket[metric]/ceiling*100)) + '%"></i></button>').join('') + '</div><div class="am-row am-plot-labels" aria-hidden="true"><span>' +
        series[0].label + '</span>' + (series.length > 3 ? '<span>' + series[Math.floor(series.length/2)].label + '</span>' : '') +
        (series.length > 1 ? '<span>' + series.at(-1).label + '</span>' : '') + '</div></div></div>' : '');
  }
  function progressCard() {
    const ordered = model.counts.unknown ? [...stages,['unknown','Unavailable','#717a76']] : stages;
    return '<div class="am-row am-card-title"><h2>Order progress</h2><strong class="am-paid">' + model.counts.all + ' total</strong></div>' +
      '<div class="am-progress-bar" aria-hidden="true">' + ordered.filter(([key]) => model.counts[key]).map(([key,,color]) => '<i style="flex:' + model.counts[key] + ';background:' + color + '"></i>').join('') +
      '</div><div class="am-progress-key">' + ordered.map(([key,label,color]) => '<div><strong data-stage="' + key + '">' + model.counts[key] +
      '</strong><i style="background:' + color + '" aria-hidden="true"></i>' + label + '</div>').join('') + '</div><div class="am-row am-pay-split am-muted">' +
      '<span>Online <strong>' + model.online + '</strong></span><span>Cash on delivery <strong>' + model.cod + '</strong></span></div>';
  }
  function categoryRows(rows) {
    const max = Math.max(1,...rows.map(row => row.revenue));
    return rows.length ? rows.map(row => '<div class="am-rank-item"><div class="am-row"><strong>' + html(row.name) + '</strong><b>' + money(row.revenue) +
      '</b></div><span aria-hidden="true"><i style="width:' + Math.max(0,100*row.revenue/max) + '%"></i></span></div>').join('') : '<p class="am-muted">No paid sales in this period.</p>';
  }
  function sellerRows() {
    if (!model.sellers.length) return '<p class="am-muted">No products sold in paid orders in this period.</p>';
    return model.sellers.slice(0,5).map(item => {
      const stock = A.stock(item.product);
      const label = !item.product ? 'Not in catalogue' : stock === null ? A.unavailable : stock + ' in stock';
      return '<div class="am-seller">' + A.photo(item.image) + '<div><strong>' + html(item.name) + '</strong><p class="am-muted">' + item.units + ' sold · ' + label +
        (stock !== null && stock < A.lowStockLimit ? ' <span class="am-pill am-stage-new">Low</span>' : '') + '</p></div><strong>' + money(item.revenue) + '</strong></div>';
    }).join('');
  }
  function buyerRows() {
    return model.buyers.length ? model.buyers.map(buyer => '<div class="am-seller"><span class="am-avatar" aria-hidden="true">' +
      html(String(buyer.name).charAt(0).toUpperCase()) + '</span><div><strong>' + html(buyer.name) + '</strong><p class="am-muted">' + html(buyer.email || '') +
      (buyer.email ? ' · ' : '') + buyer.orders + ' paid order(s)</p></div><strong>' + money(buyer.spent) + '</strong></div>').join('') : '<p class="am-muted">No recorded customers with paid sales in this period.</p>';
  }
  function orderLink(order) { return 'orders.html?order=' + encodeURIComponent(order._id); }
  function recentRows() {
    return model.recent.length ? model.recent.slice(0,5).map(order => '<a class="am-row am-recent-link" href="' + orderLink(order) +
      '"><span><strong>' + html(A.orderCode(order)) + '</strong><br><small class="am-muted">' + html(customer(order)) +
      '</small></span><span><strong>' + money(order.totalPrice) + '</strong><br>' + A.pill(A.orderStage(order)) + '</span></a>').join('') :
      '<p class="am-muted">No orders were placed in this period.</p>';
  }
  function metricCard(label,value,meta,icon) {
    return '<article class="am-card"><div class="am-row"><div><span class="am-muted">' + label + '</span><strong>' + value +
      '</strong><span class="am-muted">' + meta + '</span></div><span class="am-mini-icon ' + (icon === 'box' ? 'am-mini-stock' : '') + '">' + A.icon(icon) + '</span></div></article>';
  }
  function renderMobile() {
    const data = model;
    mobile.innerHTML = periodControl() +
      '<section class="am-card am-money-card"><div class="am-row am-card-title"><h2>Money received</h2><span class="am-pill am-paid-only">Paid orders only</span></div><div class="am-big-money" data-kpi="revenue">' +
      money(data.revenue) + '</div><div class="am-money-secondary"><div><span class="am-muted">Waiting for payment</span><strong>' + money(data.waiting) +
      '</strong></div><div><span class="am-muted">Average order</span><strong>' + money(data.average) + '</strong></div></div></section>' +
      (data.current.todo ? '<aside class="am-alert">' + A.icon('alert') + '<div><strong>' + data.current.todo + (data.current.todo === 1 ? ' order' : ' orders') +
      ' to prepare</strong><span class="am-muted">' + data.current.new + ' to confirm · ' + data.current.confirmed + ' to dispatch</span></div><a class="am-primary" href="orders.html?filter=todo">Open</a></aside>' : '') +
      '<div class="am-dashboard-metrics">' + metricCard('Orders',data.counts.all,data.counts.delivered + ' delivered','bag') +
      metricCard('Stock value',money(data.stockValue === null ? null : Math.round(data.stockValue)),data.productCount + ' products','box') + '</div>' +
      '<section class="am-card am-report-chart">' + salesChart() + '</section><section class="am-card" id="am-order-progress">' + progressCard() + '</section>' +
      '<section class="am-card"><div class="am-row am-card-title"><h2>Sales by category</h2>' +
      (data.categories.length ? '<button type="button" data-category-list>See all</button>' : '') + '</div>' + categoryRows(data.categories.slice(0,6)) + '</section>' +
      '<section class="am-card"><div class="am-row am-card-title"><h2>Best sellers</h2><a href="products.html">View products</a></div>' + sellerRows() + '</section>' +
      (report ? '<section class="am-card"><div class="am-row am-card-title"><h2>Top customers</h2><a href="customers.html">View customers</a></div>' +
      buyerRows() + '</section><section class="am-card"><div class="am-row am-card-title"><h2>Coupon use</h2><a href="discounts.html">View discounts</a></div>' +
      (data.used.length ? data.used.map(([name,count]) => '<div class="am-row"><strong>' + html(name) + '</strong><span>' + count + ' used</span></div>').join('') : '<p class="am-muted">No coupons used on paid orders in this period.</p>') +
      '</section>' : '') + '<section class="am-card"><div class="am-row am-card-title"><h2>Recent orders</h2><a href="orders.html?filter=all">View orders</a></div>' +
      recentRows() + '</section><div class="am-report-actions">' + A.iconButton('dots','Report actions','am-report-menu') + '</div>';
    const bars = mobile.querySelector('.am-plot-data');
    if (bars) bars.scrollLeft = bars.scrollWidth;
  }
  function renderDesktopChart(id,type,labels,values,colors,axis = false) {
    const canvas = document.getElementById(id);
    if (!canvas || typeof window.Chart !== 'function') return;
    charts.get(id)?.destroy();
    charts.set(id,new window.Chart(canvas,{
      type,
      data:{labels,datasets:[{label:axis ? (metric === 'orders' ? 'Orders' : 'Revenue') : '',data:values,backgroundColor:colors,borderRadius:5}]},
      options:{animation:false,responsive:true,maintainAspectRatio:false,plugins:{legend:{display:type === 'doughnut',position:'bottom'}},
        ...(type === 'bar' ? {scales:{y:{beginAtZero:true,ticks:axis && metric === 'revenue' ? {callback:value => money(value)} : {precision:0}},x:{grid:{display:false}}}} : {})}
    }));
  }
  function renderTimelineChart() {
    const series = model.timeline;
    const id = report ? 'chartTimeline' : 'revenueTimelineChart';
    const canvas = document.getElementById(id);
    if (!canvas || typeof window.Chart !== 'function') return;
    charts.get(id)?.destroy();
    charts.set(id,new window.Chart(canvas,{
      type:'line',
      data:{labels:series.map(row => row.label),datasets:[
        {label:'Money received',data:series.map(row => row.revenue),yAxisID:'revenue',borderColor:'#0f7139',backgroundColor:'#0f713921',fill:true,tension:.25},
        {label:'Paid orders',data:series.map(row => row.paid),yAxisID:'orders',borderColor:'#0f5590',borderDash:[5,4],tension:.25}
      ]},
      options:{animation:false,responsive:true,maintainAspectRatio:false,
        scales:{
          revenue:{beginAtZero:true,position:'left',ticks:{callback:value => money(value)}},
          orders:{beginAtZero:true,position:'right',grid:{drawOnChartArea:false},ticks:{precision:0}}
        }
      }
    }));
  }
  function renderCategoryDoughnut() {
    const rows = model.categories;
    set(report ? 'catCount' : 'categoryCountBadge',rows.length + (rows.length === 1 ? ' category' : ' categories'));
    renderDesktopChart(report ? 'chartCategory' : 'categoryRevenueChart','doughnut',rows.map(row => row.name),rows.map(row => row.revenue),
      ['#0f7139','#278552','#4b9970','#73ae8e','#a1c9b0','#cadfd0']);
  }
  function renderPaymentStatusChart() {
    const entries = model.counts.unknown ? [...stages,['unknown','Unavailable','#717a76']] : stages;
    renderDesktopChart(report ? 'chartStatus' : 'paymentStatusChart','bar',entries.map(([,name]) => name),
      entries.map(([key]) => model.counts[key]),entries.map(([, ,color]) => color));
  }
  function renderTopProductsLeaderboard() {
    document.getElementById(report ? 'leaderboard' : 'topProductsList').innerHTML = sellerRows();
  }
  function renderRecentFinancialOrders() {
    const recent = model.recent.slice(0,report ? 100 : 5);
    set('ledgerCount','(' + recent.length + ' of ' + model.counts.all + ')');
    const rows = document.getElementById(report ? 'ledgerBody' : 'financialOrdersTableBody');
    rows.innerHTML = recent.length ? recent.map(order => '<tr><td><a class="am-order-link" href="' + orderLink(order) + '">' + html(A.orderCode(order)) +
      '</a></td><td>' + html(A.formatDate(order.createdAt,dateTime)) + '</td><td><strong>' + html(customer(order)) + '</strong></td><td>' +
      (items(order).reduce((sum,item) => sum+qty(item),0)) + '</td>' + (report ? '<td>' + html(order.couponCode || '—') + '</td><td>' + money(order.discountPrice) + '</td>' : '') +
      '<td>' + html(order.paymentMethod || A.unavailable) + '</td><td><strong>' + money(order.totalPrice) + '</strong></td><td>' + A.pill(A.orderStage(order)) + '</td></tr>').join('') :
      '<tr><td colspan="' + (report ? '9' : '7') + '">No orders were placed in this period.</td></tr>';
  }
  function set(id,value) {
    const element = document.getElementById(id);
    if (element) element.textContent = value;
  }
  function renderDesktop() {
    const counts = model.counts;
    const delivered = counts.all ? Math.round(100*counts.delivered/counts.all) : 0;
    const receivedId = report ? 'kRevenue' : 'kpiTotalRevenue';
    set(receivedId,money(model.revenue));
    set('amDesktopRevenueBreakdown','Waiting ' + money(model.waiting) + ' / Average ' + money(model.average));
    set(report ? 'kOrders' : 'kpiTotalOrders',counts.all);
    set(report ? 'kInventory' : 'kpiInventoryValue',money(model.stockValue));
    set(report ? 'kProducts' : 'kpiProductCount',report ? model.productCount : model.productCount + ' products');
    set('kpiDeliveredRate',delivered + '% delivered');
    set('kDelivered',counts.delivered);
    set('kDeliveryRate',delivered + '%');
    set('kDiscount',money(model.discount));
    set('kCoupons',coupons ? coupons.filter(coupon => coupon.isActive && (!coupon.expiresAt || A.dayKey(coupon.expiresAt) >= A.dayKey(new Date()))).length : A.unavailable);
    set('kCollections',collections?.length ?? A.unavailable);
    set('kCustomers',customers?.filter(user => user.role === 'customer').length ?? A.unavailable);
    set('kTopCustomer',model.buyers.length ? model.buyers[0].name + ' · ' + money(model.buyers[0].spent) : 'No paid orders yet');
    set('lastUpdated','Updated ' + A.formatDate(new Date(),{hour:'numeric',minute:'2-digit'}));
    renderTopProductsLeaderboard();
    renderRecentFinancialOrders();
    renderTimelineChart();
    renderCategoryDoughnut();
    renderPaymentStatusChart();
    if (report) { renderCustomerLeaderboard(); renderCouponChart(); }
    const controls = main.querySelector('.chart-filter-pills, .tf-pills, .tf-btn');
    if (controls) for (const item of main.querySelectorAll('.chart-filter-btn,.tf-btn')) {
      item.classList.toggle('active',item.dataset.period === period);
    }
  }
  function renderCustomerLeaderboard() {
    const host = document.getElementById('customerLeaderboard');
    if (host) host.innerHTML = buyerRows();
  }
  function renderCouponChart() {
    renderDesktopChart('chartCoupons','bar',model.used.map(([key]) => key),model.used.map(([,count]) => count),'#0f7139');
  }
  function exportFinancialCSV() {
    if (!model) return;
    AdminExport.downloadCSV(report ? 'financial_report' : 'financial_sales_report',
      ['Order ID','Date Placed','Customer','Email','Units','Coupon','Discount (₹)','Payment','Amount (₹)','Payment state','Order stage'],
      model.recent.map(order => [A.orderCode(order),A.formatDate(order.createdAt,dateTime),customer(order),order.customerEmail || '',
        items(order).reduce((sum,item) => sum+qty(item),0),order.couponCode || '',order.discountPrice ?? '',order.paymentMethod || '',
        order.totalPrice ?? '',A.isPaid(order) ? 'Paid' : 'Unpaid',A.stageLabels[A.orderStage(order)]]));
  }
  function setTimeframe(value) {
    if (!Object.hasOwn(periodNames,value)) return;
    period = value;
    selectedBucket = null;
    if (rawOrders) updateReport();
  }
  function updateReport() {
    model = computeKPIs();
    renderMobile();
    renderDesktop();
  }
  async function loadFinancialDashboard() {
    if (busy) return;
    busy = true;
    const stop = rawOrders === null ? A.startLoading(status,report ? 'Loading reports' : 'Loading dashboard') : null;
    try {
      const [orders,catalogue,groups,users,offers] = await Promise.all([
        A.getList('orders?view=report'),A.getList('products'),
        report ? A.getList('collections').catch(() => null) : null,
        report ? A.getList('users').catch(() => null) : null,
        report ? A.getList('coupons/all').catch(() => null) : null
      ]);
      rawOrders = orders;
      products = catalogue;
      collections = groups;
      customers = users;
      coupons = offers;
      status.replaceChildren();
      A.updateAttention(orders,catalogue);
      updateReport();
    } catch {
      A.showError(status,report ? 'Could not load reports. Check your connection.' : 'Could not load the dashboard. Check your connection.',loadFinancialDashboard);
    } finally { stop?.(); busy = false; }
  }
  Object.assign(window,{computeKPIs,loadFinancialDashboard,loadAnalytics:loadFinancialDashboard,setTimeframe,setTF:setTimeframe,
    renderTimelineChart,renderCategoryDoughnut,renderPaymentStatusChart,renderTopProductsLeaderboard,renderRecentFinancialOrders,exportFinancialCSV,exportCSV:exportFinancialCSV,
    dashboardText:A.escapeHtml,fmt:money,fmtInt:value => Number(value).toLocaleString('en-IN',{maximumFractionDigits:0}),
    renderKPIs:renderDesktop,renderTimeline:renderTimelineChart,renderCategory:renderCategoryDoughnut,
    renderStatusChart:renderPaymentStatusChart,renderLeaderboard:renderTopProductsLeaderboard,
    renderCustomerLeaderboard,renderCouponChart,statusClass:status => 'am-stage-' + A.orderStage({status}),renderLedger:renderRecentFinancialOrders});
  document.addEventListener('DOMContentLoaded',() => {
    main = document.querySelector('.main-viewport');
    for (const child of main.children) child.classList.add('am-report-desktop');
    status = document.createElement('div');
    status.id = report ? 'report-status' : 'dashboard-status';
    mobile = document.createElement('div');
    mobile.className = 'am-mobile am-stack am-report-mobile';
    main.prepend(status,mobile);
    const desktopPills = [...main.querySelectorAll('.chart-filter-btn,.tf-btn')];
    if (desktopPills.length) {
      desktopPills.forEach(button => { button.dataset.period = button.getAttribute('onclick').match(/'([^']+)'/)[1]; });
      const today = document.createElement('button');
      today.type = 'button';
      today.className = desktopPills[0].className;
      today.dataset.period = 'today';
      today.textContent = 'Today';
      today.onclick = () => setTimeframe('today');
      desktopPills[0].before(today);
    }
    mobile.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.dataset.period) { const key = button.dataset.period; setTimeframe(key); mobile.querySelector('[data-period="' + key + '"]')?.focus({preventScroll:true}); }
      if (button.dataset.metric || button.dataset.bucket !== undefined) {
        if (button.dataset.metric) metric = button.dataset.metric;
        if (button.dataset.bucket !== undefined) selectedBucket = Number(button.dataset.bucket);
        const chart = mobile.querySelector('.am-report-chart'), oldScroll = chart.querySelector('.am-plot-data')?.scrollLeft;
        chart.innerHTML = salesChart();
        if (chart.querySelector('.am-plot-data')) chart.querySelector('.am-plot-data').scrollLeft = oldScroll || 0;
        chart.querySelector(button.dataset.metric ? '[data-metric="' + metric + '"]' : '[data-bucket="' + selectedBucket + '"]')?.focus({preventScroll:true});
      }
      if (button.hasAttribute('data-category-list')) A.openSheet('Sales by category',categoryRows(model.categories));
      if (button.classList.contains('am-report-menu')) {
        const sheet = A.openSheet('Report actions','<button type="button" class="am-sheet-row" data-report="export">Export CSV</button><button type="button" class="am-sheet-row" data-report="refresh">Refresh data</button>');
        sheet.querySelector('[data-report=export]').onclick = () => { sheet.close(); exportFinancialCSV(); };
        sheet.querySelector('[data-report=refresh]').onclick = () => { sheet.close(); loadFinancialDashboard(); };
      }
    });
    loadFinancialDashboard();
  });
})();
