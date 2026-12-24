// The few order details the admin dashboard and reports use. Addresses, payment
// references and signatures are not needed there, so they are not sent.
const fields = ['user', 'customerName', 'customerEmail', 'customerPhone', 'status', 'isPaid', 'paymentStatus',
  'paymentMethod', 'totalPrice', 'discountPrice', 'couponCode', 'createdAt'];
const itemFields = ['product', 'productId', 'name', 'qty', 'price', 'image'];
const select = [...fields, ...itemFields.map(name => 'orderItems.' + name)].join(' ');

// Older orders can lack a field; they get the same standard value as in the full order list.
function withDefaults(record, schema, names) {
  for (const name of names) {
    if (record[name] !== undefined) continue;
    const standard = schema.path(name)?.defaultValue;
    if (standard !== undefined && typeof standard !== 'function') record[name] = standard;
  }
  return record;
}

function reportOrder(Order) {
  const schema = Order.schema, itemSchema = schema.path('orderItems').schema;
  return order => {
    withDefaults(order, schema, fields);
    order.orderItems = Array.isArray(order.orderItems) ? order.orderItems.map(item => withDefaults(item, itemSchema, itemFields)) : [];
    return order;
  };
}

const reportQuery = Order => Order.find({}).select(select).sort({ createdAt: -1 }).lean();

module.exports = { reportQuery, reportOrder };
