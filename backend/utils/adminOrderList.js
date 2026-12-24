'use strict';

const paidOrCod = {
  $or: [{ isPaid: true }, { paymentStatus: 'paid' }, { paymentMethod: /cod|cash/i }]
};

const stages = {
  cancelled: { status: /^cancelled$/i },
  delivered: { status: /^delivered$/i },
  dispatched: { status: /^(dispatched|shipped)$/i },
  confirmed: { status: /^(confirmed|processing)$/i },
  new: { $and: [{ status: /^(placed|pending)$/i }, paidOrCod] },
  unpaid: { $and: [{ status: /^(placed|pending)$/i }, { $nor: paidOrCod.$or }] }
};
stages.todo = { $or: [stages.new, stages.confirmed] };

const sort = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  highest: { totalPrice: -1, createdAt: -1, _id: -1 }
};

function orderDate(value, end = false) {
  if (!/^\d{4}-\d\d-\d\d$/.test(value)) return null;
  const date = new Date(value + 'T00:00:00+05:30');
  if (!Number.isFinite(+date) || new Date(+date + 19800000).toISOString().slice(0, 10) !== value) return null;
  return end ? new Date(+date + 86400000) : date;
}

function parseOrderPage(query) {
  const { tab = 'all', sort: order = 'newest', payment = '', start = '', end = '', q = '', page = '1', limit = '30' } = query;
  if ([tab, order, payment, start, end, q, page, limit].some(value => typeof value !== 'string') ||
      (tab !== 'all' && !Object.hasOwn(stages, tab)) || !Object.hasOwn(sort, order) ||
      !['', 'cod', 'online'].includes(payment) || q.length > 120 ||
      !/^[1-9]\d{0,6}$/.test(page) || !/^[1-9]\d?$/.test(limit) || +limit > 50) return null;
  const from = start && orderDate(start);
  const until = end && orderDate(end, true);
  if ((start && !from) || (end && !until) || (from && until && from >= until)) return null;
  const clauses = tab === 'all' ? [] : [stages[tab]];
  if (payment) clauses.push(payment === 'cod' ? { paymentMethod: /cod|cash/i } : { paymentMethod: { $not: /cod|cash/i } });
  if (from || until) clauses.push({ createdAt: { ...(from && { $gte: from }), ...(until && { $lt: until }) } });
  const search = q.trim();
  if (search) {
    const escape = text => text.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');
    const literal = new RegExp(escape(search), 'i');
    const matches = ['customerName', 'customerEmail', 'customerPhone'].map(field => ({ [field]: literal }));
    const code = search.replace(/^#?(?:af-)?/i, '');
    if (/^[a-f\d]{1,24}$/i.test(code)) {
      matches.push({ $expr: { $regexMatch: { input: { $toString: '$_id' }, regex: code, options: 'i' } } });
    }
    const digits = search.replace(/\D/g, '');
    if (digits.length >= 3 && digits.length <= 24) matches.push({ customerPhone: new RegExp(digits.split('').join('[^0-9]*')) });
    clauses.push({ $or: matches });
  }
  return { filter: clauses.length ? { $and: clauses } : {}, sort: sort[order], page: Number(page), limit: Number(limit) };
}

async function countOrderStages(Order) {
  // Group compact status data in MongoDB, so the client never downloads the
  // order records just to calculate the navigation badge counts.
  const rows = await Order.aggregate([
    { $group: {
      _id: {
        status: { $toLower: { $ifNull: ['$status', ''] } },
        paid: { $or: [{ $eq: ['$isPaid', true] }, { $eq: ['$paymentStatus', 'paid'] }] },
        cod: { $regexMatch: { input: { $ifNull: ['$paymentMethod', ''] }, regex: 'cod|cash', options: 'i' } }
      },
      count: { $sum: 1 }
    } }
  ]).option({ maxTimeMS: 5000 });
  const totals = { all: 0, todo: 0, new: 0, confirmed: 0, dispatched: 0, delivered: 0, cancelled: 0, unpaid: 0, unknown: 0 };
  for (const { _id: { status, paid, cod }, count } of rows) {
    let stage = 'unknown';
    if (['placed', 'pending'].includes(status)) stage = paid || cod ? 'new' : 'unpaid';
    else if (['confirmed', 'processing'].includes(status)) stage = 'confirmed';
    else if (['shipped', 'dispatched'].includes(status)) stage = 'dispatched';
    else if (['delivered', 'cancelled'].includes(status)) stage = status;
    totals[stage] += count;
    totals.all += count;
  }
  totals.todo = totals.new + totals.confirmed;
  return totals;
}

async function findOrderPage(Order, options) {
  let total = await Order.countDocuments(options.filter).maxTimeMS(5000);
  const lastPage = () => Math.max(1, Math.ceil(total / options.limit));
  let page = Math.min(options.page, lastPage());
  const read = () => Order.find(options.filter).sort(options.sort).skip((page - 1) * options.limit)
    .limit(options.limit).select('-razorpaySignature').lean().maxTimeMS(5000);
  let orders = await read();
  // The last page can disappear while an admin edits or deletes orders.
  if (!orders.length && page > 1) {
    total = await Order.countDocuments(options.filter).maxTimeMS(5000);
    page = Math.min(page, lastPage());
    orders = await read();
  }
  return { orders, total, page, pageSize: options.limit, pages: lastPage() };
}

module.exports = { parseOrderPage, countOrderStages, findOrderPage };
