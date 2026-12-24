'use strict';

const AM = window.AdminMobile;
const API_BASE = window.storeApiOrigin + '/api';
const tbody = document.getElementById('ordersTableBody');
const searchInput = document.getElementById('orderSearchInput');
const topGlobalSearch = document.getElementById('topGlobalSearch');
const selectAllCheckbox = document.getElementById('selectAllCheckbox');
const bulkBar = document.getElementById('bulkActionsBar');
const bulkCountSpan = document.getElementById('bulkSelectedCount');
const tabs = {todo:'To do',unpaid:'Unpaid',dispatched:'Dispatched',delivered:'Delivered',cancelled:'Cancelled',all:'All'};
const actionsByStage = {
  new: ['Confirm order','check','Confirmed'],
  confirmed: ['Mark as dispatched','truck','Dispatched'],
  dispatched: ['Mark as delivered','check','Delivered'],
  unpaid: ['Check payment','refresh']
};
const initial = new URLSearchParams(location.search);
const aliases = {placed:'todo', confirmed:'todo', pending:'todo', shipped:'dispatched'};
const normalizeFilter = value => Object.hasOwn(tabs,value) ? value : aliases[value] || 'todo';
let allOrders = [], displayedOrders = [], currentFilter = normalizeFilter(initial.get('filter'));
let filters = { start:'', end:'', payment:'', sort:'newest' };
let detailId = initial.get('order'), listScroll = 0, loaded = false;
let page = 1, pages = 1, matches = 0, request, stopListLoading, searching, detailOrder;
let counts = null;
let firstLoad = !initial.get('filter');
let cards, orderTabs, unpaidNotice, selectionPanel, details, main, listState, localSearch;
const selected = new Set();
const selectedOrders = new Map();
const checking = new Set();
const fmt = AM.formatMoney, html = AM.escapeHtml;
const qty = item => AM.number(item.qty ?? item.quantity);
const person = order => String(order.customerName || order.user?.name || AM.unavailable);
const email = order => order.customerEmail || order.user?.email || '';
const phoneNumber = order => order.customerPhone || order.user?.phone || '';
const tel = order => String(phoneNumber(order)).replace(/[^\d+]/g,'');
const orderDate = order => AM.formatDate(order.createdAt,{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'});
const time = value => value ? AM.formatDate(value,{hour:'numeric',minute:'2-digit'}) : '';
const findOrder = id => {
  const key = String(id);
  if (detailOrder && String(detailOrder._id) === key) return detailOrder;
  return allOrders.find(order => String(order._id) === key) || selectedOrders.get(key);
};
const isCancelable = order => order && !['delivered','cancelled','unknown'].includes(AM.orderStage(order));
const unpaidOnline = order => !AM.isPaid(order) && !AM.isCOD(order);
const payment = order => order.refundStatus === 'due' ? 'Refund due' : order.refundStatus === 'refunded' ? 'Refunded' : AM.isPaid(order) ? 'Paid' : AM.isCOD(order) ? 'Cash on delivery' : order.paymentStatus === 'failed' ? 'Payment failed' : 'Payment pending';
const refundDue = order => order?.refundStatus === 'due';
const paymentClass = order => refundDue(order) ? 'am-payment-wait' : AM.isPaid(order) ? 'am-paid' : AM.isCOD(order) ? 'am-muted' : 'am-payment-wait';
const params = (action,id) => ' data-order-action="' + action + '" data-id="' + html(id) + '"';
const getActiveSearchQuery = () => (searchInput.value || topGlobalSearch?.value || '').toLowerCase().trim();

function applyFilterAndRender() {
  clearTimeout(searching);
  page = 1;
  renderTabs();
  return fetchOrders();
}
function renderCurrentPage() {
  displayedOrders = allOrders;
  renderTabs();
  if (AM.phone.matches) renderMobileOrders();
  else renderOrders(displayedOrders);
  if (detailId && detailOrder) renderDetails();
  updateSelectionState();
  for (const pager of document.querySelectorAll('.am-order-pagination')) {
    pager.querySelector('[data-page-label]').textContent =
      'Page ' + page + ' of ' + pages + ' · ' + matches + (matches === 1 ? ' matching order' : ' matching orders');
    pager.querySelector('[data-order-action="previous"]').disabled = page <= 1;
    pager.querySelector('[data-order-action="next"]').disabled = page >= pages;
  }
}
function goToPage(next) {
  if (next < 1 || next > pages || next === page) return;
  page = next;
  main.scrollTop = 0;
  return fetchOrders();
}
function switchFilterTab(value) {
  currentFilter = normalizeFilter(value);
  const url = new URL(location.href);
  url.searchParams.set('filter',value);
  history.replaceState(history.state,'',url);
  applyFilterAndRender();
  const active = orderTabs?.querySelector('[aria-pressed=true]');
  if (active) orderTabs.scrollLeft = Math.max(0,active.offsetLeft-orderTabs.offsetLeft-16);
}
function updateSubModuleCounts() {
  if (!counts) return;
  const values = {ordersTotalCount:counts.all,cntAll:counts.all,cntPlaced:counts.todo,cntConfirmed:counts.unpaid,cntDispatched:counts.dispatched,cntDelivered:counts.delivered,cntCancelled:counts.cancelled};
  for (const [id,count] of Object.entries(values)) document.getElementById(id).textContent = ' (' + count + ')';
  AM.updateAttention(counts);
  if (!detailId) AM.setHeader('Orders',counts.all + (counts.all === 1 ? ' order' : ' orders') + ' · updated just now');
}
function renderTabs() {
  for (const button of orderTabs.querySelectorAll('button')) {
    const stage = button.dataset.filter;
    button.setAttribute('aria-pressed',String(stage === currentFilter));
    button.querySelector('span').textContent = counts ? counts[stage] : '';
  }
  for (const button of document.querySelectorAll('.tab-pill-btn')) button.classList.toggle('active',normalizeFilter(button.dataset.filter) === currentFilter);
  unpaidNotice.hidden = currentFilter !== 'unpaid';
}
async function fetchOrders() {
  request?.abort();
  stopListLoading?.();
  const current = new AbortController();
  request = current;
  const params = new URLSearchParams({ ...filters, tab: currentFilter, page, q: getActiveSearchQuery().slice(0, 120) });
  stopListLoading = AM.startLoading(listState, 'Loading orders', !loaded);
  tbody.innerHTML = '<tr><td colspan="9" role="status">Loading orders…</td></tr>';
  cards.replaceChildren();
  for (const button of document.querySelectorAll('.am-order-pagination button')) button.disabled = true;
  try {
    const signal = AbortSignal.any([current.signal, AbortSignal.timeout(20000)]);
    const response = await fetch(API_BASE + '/orders/admin-page?' + params, { signal, cache: 'no-store' });
    if (!response.ok) throw Error('Orders unavailable');
    const result = await response.json();
    if (request !== current) return;
    if (!Array.isArray(result.orders) || !result.counts) throw Error('Invalid order page');
    ({ orders: allOrders, page, pages, total: matches, counts } = result);
    // Nothing waiting: open on all orders, so past orders do not look missing.
    const showAll = firstLoad && currentFilter === 'todo' && !counts.todo && counts.all && !getActiveSearchQuery();
    firstLoad = false;
    if (showAll) {
      currentFilter = 'all';
      return await fetchOrders();
    }
    for (const order of allOrders) {
      if (selected.has(String(order._id))) selectedOrders.set(String(order._id), order);
    }
    loaded = true;
    listState.replaceChildren();
    updateSubModuleCounts();
    renderCurrentPage();
  } catch {
    if (request !== current || current.signal.aborted) return;
    loaded = false;
    allOrders = displayedOrders = [];
    updateSelectionState();
    AM.showError(listState, 'Could not load orders. Check your connection.', fetchOrders);
    tbody.innerHTML = '<tr><td colspan="9">Could not load orders. <button type="button">Retry</button></td></tr>';
    tbody.querySelector('button').onclick = fetchOrders;
  } finally {
    if (request === current) {
      stopListLoading();
      stopListLoading = null;
      request = null;
    }
  }
}
function formatShippingAddress(address) {
  if (typeof address === 'string') return address.trim() || AM.unavailable;
  if (!address) return AM.unavailable;
  const fields = [address.address,address.apartment,address.city,address.state,address.postalCode || address.pinCode,address.country];
  const parts = fields.flatMap(field => String(field ?? '').split(',')).map(part => part.trim()).filter(Boolean);
  return parts.filter((part,index) => parts.findIndex(other => other.toLowerCase() === part.toLowerCase()) === index).join(', ') || AM.unavailable;
}
function formatOrderItems(items) {
  if (!Array.isArray(items) || !items.length) return AM.unavailable;
  return items.map(item => {
    const count = qty(item), price = AM.number(item.price);
    return '<div class="am-seller">' + AM.photo(item.image) + '<div><strong>' + html(item.name || item.title || AM.unavailable) + '</strong><div class="am-muted">' +
      html([item.unit || item.weight,count === null ? AM.unavailable : count + ' × ' + fmt(price)].filter(Boolean).join(' · ')) + '</div></div><strong>' +
      fmt(count === null || price === null ? null : count*price) + '</strong></div>';
  }).join('');
}
function actionButton(order, desktop = false) {
  const stage = AM.orderStage(order), action = actionsByStage[stage];
  if (!action || (action[2] && unpaidOnline(order))) return '';
  const busy = checking.has(String(order._id));
  return '<button type="button" class="' + (desktop ? 'btn-stage' : 'am-primary') + '"' + params('primary',order._id) +
    (busy ? ' disabled' : '') + '>' + AM.icon(action[1]) + (busy ? 'Checking…' : action[0]) + '</button>';
}
function orderDetailLink(order, className = '') {
  const query = new URLSearchParams(location.search);
  query.set('order',order._id);
  return '<a class="' + className + '" href="?' + html(query) + '"' + params('details',order._id) + '>' + html(AM.orderCode(order)) + '</a>';
}
function renderOrders(orders) {
  if (!orders.length) { tbody.innerHTML = '<tr><td colspan="9">No orders match these filters.</td></tr>'; return; }
  const rows = orders.map(order => {
    const id = String(order._id), stage = AM.orderStage(order);
    const row = document.createElement('tr');
    Object.assign(row.dataset,{id,orderNumber:AM.orderCode(order).slice(4),customer:person(order),email:email(order),phone:phoneNumber(order),total:fmt(order.totalPrice),status:stage,date:orderDate(order)});
    row.innerHTML = '<td><input type="checkbox" aria-label="Select ' + html(AM.orderCode(order)) + '" class="custom-checkbox row-checkbox" value="' + html(id) + '"></td>' +
      '<td>' + orderDetailLink(order,'am-order-link') + '</td><td>' + html(orderDate(order)) + '</td><td class="customer-cell"><strong>' + html(person(order)) +
      '</strong><div>' + html(phoneNumber(order)) + '</div><div>' + html(email(order)) + '</div><div class="am-muted">' + html(formatShippingAddress(order.shippingAddress)) + '</div></td>' +
      '<td>' + formatOrderItems(order.orderItems) + '</td><td><strong>' + fmt(order.totalPrice) + '</strong>' + breakdown(order,true) + '</td><td><strong class="' +
      paymentClass(order) + '">' + payment(order) + '</strong><div>' + html(order.paymentMethod || AM.unavailable) + '</div><div>' + html(order.razorpayPaymentId || order.paymentId || '') + '</div></td>' +
      '<td>' + AM.pill(stage) + (stage === 'cancelled' && order.cancellationReason ? '<div class="am-muted">' + html(order.cancellationReason) + '</div>' : '') + '</td>' +
      '<td><div class="am-order-actions">' + actionButton(order,true) +
      (isCancelable(order) ? '<button type="button" class="btn-stage-cancel"' + params('cancel',id) + '>Cancel order</button>' : '') +
      '<button type="button" class="btn-stage"' + params('invoice',id) + '>Email invoice</button></div></td>';
    return row;
  });
  tbody.replaceChildren(...rows);
}
function contact(order,type) {
  const value = type === 'phone' ? tel(order) : String(email(order)).trim();
  if (!value) return '';
  const href = type === 'phone' ? 'tel:' + value : 'mailto:' + encodeURIComponent(value).replace(/%40/g,'@');
  const label = type === 'phone' ? 'Call customer' : 'Email customer';
  return '<a class="am-icon" href="' + html(href) + '" aria-label="' + label + '" title="' + label + '">' + AM.icon(type) + '</a>';
}
function card(order) {
  const id = String(order._id), stage = AM.orderStage(order);
  const items = order.orderItems || [], first = items[0], count = first && qty(first);
  const summary = first ? (first.name || first.title || AM.unavailable) + (items.length > 1 ? ' + ' + (items.length-1) + ' more' : count != null ? ' × ' + count : '') : AM.unavailable;
  const address = order.shippingAddress;
  const area = address && typeof address === 'object' ? [address.area || address.locality || address.city,address.postalCode || address.pinCode].filter(Boolean).join(', ') : '';
  return '<article class="am-card am-order-card' + (selected.has(id) ? ' is-selected' : '') + '" data-card-id="' + html(id) + '"><div class="am-row am-card-header"><div>' +
    orderDetailLink(order) + '<span class="am-muted">' + html(time(order.createdAt)) + '</span></div>' + AM.pill(stage) + '</div><div class="am-order-info">' +
    AM.photo(first?.image) + '<div><strong>' + html(person(order)) + '</strong><span class="am-muted">' + html(summary) + '</span>' +
    (area ? '<span class="am-muted">' + AM.icon('pin') + ' ' + html(area) + '</span>' : '') + '</div><div class="am-order-money"><strong>' + fmt(order.totalPrice) +
    '</strong><small class="' + paymentClass(order) + '">' + payment(order) + '</small></div></div><div class="am-order-actions">' + actionButton(order) + contact(order,'phone') +
    '<button type="button" class="am-icon" aria-label="More actions for ' + html(AM.orderCode(order)) + '"' + params('more',id) + '>' + AM.icon('dots') + '</button></div></article>';
}
function renderMobileOrders() {
  if (!displayedOrders.length) {
    const filtered = getActiveSearchQuery() || filters.start || filters.end || filters.payment;
    const [key,label] = filtered ? ['reset','Clear filters'] : currentFilter === 'all' ? ['refresh','Refresh orders'] : ['all','View all orders'];
    cards.innerHTML = '<div class="am-card am-message"><p>' + (filtered ? 'No orders match these filters.' : 'There are no orders in this tab.') +
      '</p><button type="button" class="am-primary" data-order-action="' + key + '">' + label + '</button></div>';
    return;
  }
  const groups = new Map();
  for (const order of displayedOrders) {
    const key = AM.dayKey(order.createdAt);
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(order);
  }
  cards.innerHTML = [...groups].map(([date,group]) => {
    const title = date ? (date === AM.dayKey(new Date()) ? 'Today, ' : '') + AM.formatDate(group[0].createdAt,{day:'numeric',month:'long'}) : 'Date unavailable';
    return '<section class="am-order-group"><h2 class="am-row">' + title + '<span class="am-muted">' + group.length +
      (group.length === 1 ? ' order' : ' orders') + '</span></h2>' + group.map(card).join('') + '</section>';
  }).join('');
}
function filterSheet() {
  const sheet = AM.openSheet('Filter orders','<div class="am-form-fields"><label>Start date<input type="date" name="start" value="' + html(filters.start) +
    '"></label><label>End date<input type="date" name="end" value="' + html(filters.end) +
    '"></label><label>Payment type<select name="payment"><option value="">All payment types</option><option value="online">Online</option><option value="cod">Cash on delivery</option></select></label>' +
    '<label>Sort by<select name="sort"><option value="newest">Newest</option><option value="oldest">Oldest</option><option value="highest">Highest amount</option></select></label></div>',{
      label:'Apply filters',pending:'Applying…',run:body => {
        const next = Object.fromEntries([...body.querySelectorAll('input,select')].map(node => [node.name,node.value]));
        if (next.start && next.end && next.start > next.end) throw Error('Enter an end date on or after the start date.');
        filters = next;
        return applyFilterAndRender;
      }
    });
  sheet.querySelector('[name=payment]').value = filters.payment;
  sheet.querySelector('[name=sort]').value = filters.sort;
}
function orderMenu(order) {
  const row = (key,label,icon,extra = '') => '<button type="button" class="am-sheet-row ' + extra + '"' + params(key,order._id) + '><span>' + label +
    '</span>' + AM.icon(icon) + '</button>';
  AM.openSheet(AM.orderCode(order),row('details','View details','next') + row('invoice','Email invoice','mail') + row('copy','Copy order number','bag') +
    row('select',selected.has(String(order._id)) ? 'Deselect' : 'Select','check') + (isCancelable(order) ? row('cancel','Cancel order','alert','am-danger-text') : ''));
}
function breakdown(order,compact = false) {
  const rows = [['Items',order.itemsPrice],['Discount' + (order.couponCode ? ' (' + order.couponCode + ')' : ''),-Math.abs(AM.number(order.discountPrice) || 0)],['Fresh Coins',-Math.abs(AM.number(order.coinsRedeemed) || 0)],
    ['Delivery',order.shippingPrice],['Tax',order.taxPrice],['Donation',order.donationPrice]].filter(([,amount]) => AM.number(amount));
  if (compact) return rows.length ? '<div class="am-muted">' + rows.map(([label,amount]) => '<div>' + html(label) + ' ' + fmt(amount) + '</div>').join('') + '</div>' : '';
  return '<div class="am-detail-totals">' + rows.map(([label,amount]) => '<div class="am-row am-muted"><span>' + html(label) + '</span><span>' + fmt(amount) + '</span></div>').join('') +
    '<div class="am-row"><strong>Total</strong><strong>' + fmt(order.totalPrice) + '</strong></div></div>';
}
function progress(order) {
  const stage = AM.orderStage(order);
  if (stage === 'cancelled') return '<p class="am-muted">' + html(order.cancellationReason || 'Cancellation reason unavailable.') + '</p>';
  const completed = {new:0,unpaid:0,confirmed:1,dispatched:2,delivered:3,unknown:-1}[stage];
  const steps = [['Placed',order.createdAt],['Confirmed',order.confirmedAt],['Dispatched',order.dispatchedAt || order.shippedAt],['Delivered',order.deliveredAt]];
  return '<ol class="am-order-progress">' + steps.map(([label,date],index) => {
    const done = index <= completed, next = index === completed+1;
    return '<li class="' + (done ? 'done' : next ? 'next' : '') + '"><span>' + (done ? AM.icon('check') : '') + '</span><strong>' + label +
      '</strong>' + (done && date ? '<small>' + html(time(date)) + '</small>' : next ? '<small>Next</small>' : '') + '</li>';
  }).join('') + '</ol>';
}
function renderDetails() {
  const order = findOrder(detailId);
  main.classList.add('am-details-main');
  document.body.classList.add('am-order-open');
  details.hidden = false;
  if (!order) {
    details.innerHTML = '<div class="am-card am-message"><p>We couldn’t find that order.</p><button type="button" data-order-action="back" class="am-primary">Back to orders</button></div>';
    AM.setHeader('Order details','Order unavailable',closeOrderDetails);
    return;
  }
  AM.setHeader(AM.orderCode(order),'Placed ' + orderDate(order),closeOrderDetails);
  const stage = AM.orderStage(order), address = formatShippingAddress(order.shippingAddress), items = order.orderItems || [];
  const initials = person(order) === AM.unavailable ? '–' : person(order).trim().split(/\s+/).slice(0,2).map(word => word.charAt(0).toUpperCase()).join('');
  const paymentId = order.razorpayPaymentId || order.paymentId;
  const action = actionButton(order);
  details.innerHTML = '<div class="am-detail-top am-desktop"><button type="button" class="am-primary" data-order-action="back">' + AM.icon('back') + 'Orders</button> <strong>' +
    html(AM.orderCode(order)) + '</strong></div><section class="am-card"><div class="am-row am-card-title"><h2>Progress</h2>' + AM.pill(stage) + '</div>' + progress(order) +
    '</section><section class="am-card"><div class="am-row am-detail-contact"><span class="am-avatar" aria-hidden="true">' + html(initials) + '</span><div><strong>' + html(person(order)) +
    '</strong><div class="am-muted">' + html(phoneNumber(order) || email(order) || AM.unavailable) + '</div></div><div class="am-detail-actions">' + contact(order,'phone') +
    contact(order,'mail') + '</div></div><div class="am-row am-detail-address">' + AM.icon('pin') + '<div><strong>Delivery address</strong><p class="am-muted">' + html(address) + '</p></div>' +
    (address !== AM.unavailable ? '<a class="am-text-action" href="https://www.google.com/maps/search/?api=1&amp;query=' + html(encodeURIComponent(address)) +
    '" target="_blank" rel="noopener noreferrer">Map</a>' : '') + '</div></section><section class="am-card"><div class="am-row am-card-title"><h2>Items</h2><span class="am-muted">' +
    items.length + (items.length === 1 ? ' item' : ' items') + '</span></div>' + formatOrderItems(items) + breakdown(order) +
    '</section><section class="am-card"><div class="am-row"><div><strong>' + (AM.isPaid(order) && !AM.isCOD(order) ? 'Paid online' : 'Payment') +
    '</strong><p class="am-muted">' + html(order.paymentMethod || AM.unavailable) + (order.paidAt ? ' · ' + html(AM.formatDate(order.paidAt,{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})) : '') +
    '</p>' + (paymentId ? '<p class="am-muted">' + html(paymentId) + '</p>' : '') + '</div><strong class="' + paymentClass(order) + '">' + payment(order) +
    '</strong></div>' + (refundDue(order) ? '<p class="am-muted">Refund ' + fmt(order.totalPrice) + ' in Razorpay using the payment number above. Then mark it here.</p><button type="button" class="am-primary" style="margin-top:10px"' +
    params('refunded',order._id) + '>Mark as refunded</button>' : '') + '</section><section class="am-card"><button type="button" class="am-sheet-row"' + params('invoice',order._id) + '>' + AM.icon('mail') + 'Email invoice' + AM.icon('next') +
    '</button>' + (isCancelable(order) ? '<button type="button" class="am-sheet-row am-danger-text"' + params('cancel',order._id) + '>' + AM.icon('alert') + 'Cancel order' + AM.icon('next') + '</button>' : '') +
    '</section>' + (action ? '<div class="am-order-detail-footer">' + action + '</div>' : '');
}
function openOrderDetails(id) {
  const url = new URL(location.href);
  if (!detailId) listScroll = main.scrollTop;
  url.searchParams.set('order',id);
  history.pushState({adminOrderDetail:true},'',url);
  showOrderFromLocation();
}
function closeOrderDetails() {
  if (!detailId) return false;
  if (history.state?.adminOrderDetail) history.back();
  else {
    const url = new URL(location.href);
    url.searchParams.delete('order');
    history.replaceState(history.state,'',url);
    showOrderFromLocation();
  }
  return true;
}
function showOrderFromLocation() {
  detailId = new URLSearchParams(location.search).get('order');
  if (detailId) { void loadOrderDetails(detailId); main.scrollTop = 0; }
  else {
    main.classList.remove('am-details-main');
    document.body.classList.remove('am-order-open');
    details.hidden = true;
    if (loaded) updateSubModuleCounts(); else AM.defaultHeader();
    main.scrollTop = listScroll;
  }
  updateSelectionState();
}

async function loadOrderDetails(id) {
  detailOrder = null;
  main.classList.add('am-details-main');
  document.body.classList.add('am-order-open');
  details.hidden = false;
  const stop = AM.startLoading(details, 'Loading order details');
  try {
    const order = await requestOrder('/orders/' + encodeURIComponent(id), 'GET');
    if (detailId !== id) return;
    detailOrder = order;
    renderDetails();
  } catch (error) {
    if (detailId !== id) return;
    if (error.status === 404) renderDetails();
    else AM.showError(details, 'Could not load order details.', () => loadOrderDetails(id));
  } finally { stop(); }
}

function attachRowCheckboxListeners() {
  tbody.addEventListener('change',event => {
    if (event.target.matches('.row-checkbox')) toggleSelection(event.target.value,event.target.checked);
  });
}
function getSelectedRows() {
  return [...selected].map(findOrder).filter(Boolean).map(raw => ({
    id:String(raw._id),orderNumber:AM.orderCode(raw).slice(4),customer:person(raw),email:email(raw),phone:phoneNumber(raw),
    total:fmt(raw.totalPrice),status:AM.stageLabels[AM.orderStage(raw)],date:orderDate(raw),raw
  }));
}
function toggleSelection(id,checked = !selected.has(String(id))) {
  if (checked) selected.add(String(id)); else selected.delete(String(id));
  updateSelectionState();
}
function updateSelectionState() {
  for (const key of selectedOrders.keys()) if (!selected.has(key)) selectedOrders.delete(key);
  for (const order of allOrders) if (selected.has(String(order._id))) selectedOrders.set(String(order._id), order);
  bulkCountSpan.textContent = selected.size;
  bulkBar.classList.toggle('active',selected.size > 0);
  const shown = displayedOrders.filter(order => selected.has(String(order._id))).length;
  selectAllCheckbox.checked = shown > 0 && shown === displayedOrders.length;
  selectAllCheckbox.indeterminate = shown > 0 && !selectAllCheckbox.checked;
  for (const input of tbody.querySelectorAll('.row-checkbox')) {
    input.checked = selected.has(input.value);
    input.closest('tr').classList.toggle('row-selected',input.checked);
  }
  for (const node of cards?.querySelectorAll('[data-card-id]') || []) node.classList.toggle('is-selected',selected.has(node.dataset.cardId));
  if (selectionPanel) {
    selectionPanel.hidden = selected.size === 0 || Boolean(detailId);
    selectionPanel.querySelector('strong').textContent = selected.size + ' selected';
    document.body.classList.toggle('am-selection-open',!selectionPanel.hidden);
  }
}
function deselectAll() { selected.clear(); selectedOrders.clear(); updateSelectionState(); }

async function requestOrder(path,method,payload) {
  let response;
  try {
    response = await fetch(API_BASE + path,{method,...(payload ? {headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)} : {})});
  } catch { throw Error('Connection lost. Try again.'); }
  const body = await response.json().catch(() => null);
  if (!response.ok) throw Object.assign(Error(body?.message || 'Could not save the change. Try again.'),{status:response.status});
  return body;
}
function applySavedOrder(order,response,status,extra = {}) {
  const updated = response?.order || response?.updatedOrder || response;
  const values = updated && String(updated._id) === String(order._id) ? updated : {status,...extra};
  const updatedOrder = { ...order, ...values };
  if (String(order._id) === detailId) detailOrder = updatedOrder;
  if (selected.has(String(order._id))) selectedOrders.set(String(order._id), updatedOrder);
  allOrders = allOrders.map(entry => String(entry._id) === String(order._id) ? updatedOrder : entry);
  try {
    const cache = JSON.parse(localStorage.getItem('arshith_user_orders') || '[]');
    if (Array.isArray(cache) && cache.some(entry => String(entry._id) === String(order._id))) {
      localStorage.setItem('arshith_user_orders',JSON.stringify(cache.map(entry => String(entry._id) === String(order._id) ? {...entry,...values} : entry)));
    }
  } catch { /* The server remains the source of order state. */ }
  if (detailId && detailOrder) renderDetails();
  void fetchOrders();
}
function updateOrderStatus(orderId,newStatus) {
  const order = findOrder(orderId);
  if (!order) return;
  if (newStatus === 'Cancelled') return openCancelOrderModal(orderId);
  const action = actionsByStage[AM.orderStage(order)];
  if (unpaidOnline(order) || !action?.[2] || action[2] !== newStatus) return;
  const code = AM.orderCode(order);
  const question = newStatus === 'Confirmed' ? 'Confirm ' + code + '?' : 'Mark ' + code + ' as ' + newStatus.toLowerCase() + '?';
  AM.openSheet(action[0],'<p>' + html(question) + ' The customer will be emailed.</p>',{
    label:action[0],
    run:async () => {
      const current = findOrder(orderId);
      if (!current || unpaidOnline(current) || actionsByStage[AM.orderStage(current)]?.[2] !== newStatus) throw Error('The status changed. Refresh and try again.');
      const result = await requestOrder('/orders/' + encodeURIComponent(orderId) + '/status','PUT',{status:newStatus,isDelivered:newStatus === 'Delivered'});
      return () => {
        applySavedOrder(order,result,newStatus,{isDelivered:newStatus === 'Delivered'});
        AdminToast.show('Order marked as ' + newStatus.toLowerCase() + '.');
      };
    }
  });
}
function markRefunded(order) {
  if (!refundDue(order)) return;
  AM.openSheet('Mark as refunded','<p>Have you already refunded ' + fmt(order.totalPrice) + ' in Razorpay? This only records it. It does not send any money.</p>',{
    label:'Yes, refund is done',
    run:async () => {
      const result = await requestOrder('/orders/' + encodeURIComponent(order._id) + '/refunded','PUT');
      return () => {
        applySavedOrder(order,result,'Cancelled',{refundStatus:'refunded'});
        AdminToast.show('Marked as refunded.');
      };
    }
  });
}
function bulkSetOrderStatus(newStatus) {
  const rows = getSelectedRows();
  const advance = ['Confirmed','Dispatched','Delivered'].includes(newStatus);
  if (!advance && newStatus !== 'Cancelled') return;
  const eligible = order => order && (advance ? !unpaidOnline(order) : isCancelable(order));
  const ids = rows.filter(({raw}) => eligible(raw)).map(({id}) => id);
  const skipped = rows.length - ids.length;
  if (!ids.length) {
    if (skipped) AdminToast.show(skipped + (advance ? ' unpaid online order(s) left out.' : ' order(s) could not be cancelled.'),'info');
    return;
  }
  const extra = skipped ? ' ' + skipped + (advance ? ' unpaid online order(s) will be left out.' : ' order(s) cannot be cancelled.') : '';
  const content = '<p>Update ' + ids.length + ' order(s) to ' + html(newStatus.toLowerCase()) + '? The customers will be emailed.' + extra + '</p>' +
    (newStatus === 'Cancelled' ? '<div class="am-form-fields"><label>Cancellation reason<textarea required>Item(s) out of stock or unavailable</textarea></label></div>' : '');
  AM.openSheet('Change order status',content,{
    label:'Update ' + ids.length + ' order(s)',
    run:async body => {
      const reason = body.querySelector('textarea')?.value.trim();
      if (newStatus === 'Cancelled' && !reason) throw Error('Enter a cancellation reason.');
      const currentIds = ids.filter(id => eligible(findOrder(id)));
      if (!currentIds.length) throw Error('These orders are no longer eligible.');
      const result = await requestOrder('/orders/bulk-status','PUT',{ids:currentIds,status:newStatus,cancellationReason:reason,reason});
      const updated = result?.count ?? currentIds.length;
      return () => {
        deselectAll();
        const totalSkipped = rows.length-updated;
        AdminToast.show('Updated ' + updated + ' order(s).' + (totalSkipped ? ' ' + totalSkipped + ' left out.' : ''));
        fetchOrders();
      };
    }
  });
}
function bulkDeleteOrders() {
  const ids = getSelectedRows().map(({id}) => id);
  if (!ids.length) return;
  AM.openSheet('Delete selected orders','<p>Permanently delete ' + ids.length + ' order(s)? This cannot be undone. Reserved stock from active orders will be restored.</p>',{
    label:'Delete ' + ids.length + ' order(s)',danger:true,
    run:async () => {
      await requestOrder('/orders/bulk-delete','POST',{ids});
      return () => {
        allOrders = allOrders.filter(order => !ids.includes(String(order._id)));
        deselectAll();
        updateSubModuleCounts();
        applyFilterAndRender();
        AdminToast.show('Deleted ' + ids.length + ' order(s).');
        fetchOrders();
      };
    }
  });
}
async function checkOrderPayment(order) {
  const id = String(order._id);
  if (checking.has(id) || AM.orderStage(order) !== 'unpaid') return;
  checking.add(id);
  const buttons = [...document.querySelectorAll('[data-order-action=primary]')].filter(node => node.dataset.id === id);
  const original = buttons.map(node => node.innerHTML);
  buttons.forEach(node => { node.disabled = true; node.textContent = 'Checking…'; });
  try {
    const result = await requestOrder('/payment/check-status/' + encodeURIComponent(id),'GET');
    if (result?.isPaid === true) {
      checking.delete(id);
      applySavedOrder(order,result,'Confirmed',{isPaid:true,paymentStatus:'paid'});
      AdminToast.show(result.cancelled ? 'Payment received, but this order is cancelled. A refund is due.' : 'Payment received. Order confirmed.',result.cancelled ? 'error' : undefined);
      await fetchOrders();
    } else AdminToast.show('No payment found yet.','info');
  } catch (error) {
    AdminToast.show(error.status === 409 ? 'This payment cannot be checked automatically. Check it in Razorpay.' : 'Could not check payment. Try again.','error');
  } finally {
    checking.delete(id);
    buttons.forEach((node,index) => { node.disabled = false; node.innerHTML = original[index]; });
  }
}
function sendInvoiceEmail(orderId) {
  const order = findOrder(orderId);
  if (!order) return;
  AM.openSheet('Email invoice','<p>Send the invoice for ' + html(AM.orderCode(order)) + ' to the customer?</p>',{
    label:'Send invoice',pending:'Sending…',
    run:async () => {
      const data = await requestOrder('/orders/' + encodeURIComponent(orderId) + '/send-invoice','POST');
      if (!data?.success) throw Error(data?.message || 'Could not send the invoice.');
      return () => AdminToast.show('Invoice emailed.');
    }
  });
}
function openCancelOrderModal(orderId) {
  const order = findOrder(orderId);
  if (!isCancelable(order)) return;
  document.getElementById('cancelOrderId').value = orderId;
  document.getElementById('cancelOrderSubtitle').textContent = AM.orderCode(order) + ' · ' + person(order);
  document.getElementById('cancelReasonPreset').selectedIndex = 0;
  onCancelReasonPresetChange();
  document.getElementById('cancelOrderModal').style.display = 'flex';
}
function closeCancelOrderModal() {
  if (!document.getElementById('cancelOrderSubmitBtn').disabled) document.getElementById('cancelOrderModal').style.display = 'none';
}
function onCancelReasonPresetChange() {
  const preset = document.getElementById('cancelReasonPreset');
  const field = document.getElementById('cancelReasonDetails');
  field.value = preset.value === 'Custom' ? '' : preset.value;
  if (preset.value === 'Custom') field.focus();
}
async function submitCancelOrder(event) {
  event.preventDefault();
  const order = findOrder(document.getElementById('cancelOrderId').value);
  const reason = document.getElementById('cancelReasonDetails').value.trim();
  const button = document.getElementById('cancelOrderSubmitBtn');
  const label = document.getElementById('cancelSubmitBtnText');
  if (button.disabled || !isCancelable(order) || !reason) return;
  button.disabled = true;
  label.textContent = 'Cancelling…';
  try {
    const body = {status:'Cancelled',cancellationReason:reason,reason};
    const result = await requestOrder('/orders/' + encodeURIComponent(order._id) + '/status','PUT',body);
    applySavedOrder(order,result,'Cancelled',body);
    AdminToast.show('Order cancelled. The customer will be emailed.');
    button.disabled = false;
    closeCancelOrderModal();
  } catch (error) { AdminToast.show(error.message,'error'); }
  finally { button.disabled = false; label.textContent = 'Confirm & Email Customer'; }
}
function handleSyncedSearch(source,target) {
  for (const input of [target,localSearch,searchInput]) if (input && input !== source) input.value = source.value;
  clearTimeout(searching);
  searching = setTimeout(applyFilterAndRender, 250);
}
function initOrders() {
  main = document.querySelector('.main-viewport');
  document.querySelector('.data-card:has(#ordersTableBody)').classList.add('am-order-legacy');
  main.querySelector('.page-top-header').classList.add('am-desktop');
  main.insertAdjacentHTML('afterbegin','<section class="am-mobile am-orders-view" aria-label="Orders"><div class="am-stack"><div class="am-order-toolbar">' + AM.icon('search') +
    '<input type="search" id="am-order-search" aria-label="Order number, name or phone" placeholder="Order number, name or phone">' + AM.iconButton('filter','Filter orders','am-filter-orders') +
    '</div><div class="am-tabs" aria-label="Order status">' + Object.entries(tabs).map(([key,label]) => '<button type="button" data-filter="' + key + '">' + label + '<span></span></button>').join('') +
    '</div><aside class="am-alert am-unpaid-notice" hidden>' + AM.icon('alert') + '<div><strong>Do not pack these yet.</strong><span class="am-muted">Checkout was started but payment is not received.</span></div></aside>' +
    '<div class="am-order-state"></div><div class="am-order-list"></div></div></section><section class="am-order-detail" aria-label="Order details" hidden></section>');
  document.body.insertAdjacentHTML('beforeend','<div class="am-mobile am-order-selection" hidden><strong></strong>' +
    '<button type="button" data-order-action="bulk-status">Status</button><button type="button" data-order-action="export">Export</button>' +
    '<button type="button" data-order-action="print">Print</button><button type="button" class="am-danger-text" data-order-action="delete">Delete</button>' +
    '<button type="button" data-order-action="deselect">Close</button></div>');
  cards = main.querySelector('.am-order-list');
  orderTabs = main.querySelector('.am-tabs');
  unpaidNotice = main.querySelector('.am-unpaid-notice');
  localSearch = document.getElementById('am-order-search');
  selectionPanel = document.querySelector('.am-order-selection');
  details = main.querySelector('.am-order-detail');
  listState = main.querySelector('.am-order-state');
  const pagination = '<nav class="am-order-pagination am-row" aria-label="Order pages" style="gap:8px;padding:12px;flex-wrap:wrap">' +
    '<button type="button" class="am-primary" data-order-action="previous" disabled>Previous</button>' +
    '<span role="status" data-page-label></span>' +
    '<button type="button" class="am-primary" data-order-action="next" disabled>Next</button></nav>';
  cards.insertAdjacentHTML('afterend', pagination);
  tbody.closest('table').insertAdjacentHTML('afterend', pagination);
  selectAllCheckbox.setAttribute('aria-label','Select all orders on this page');
  main.querySelector('.am-filter-orders').onclick = filterSheet;
  orderTabs.onclick = event => {
    const button = event.target.closest('button[data-filter]');
    if (button) switchFilterTab(button.dataset.filter);
  };
  for (const input of [searchInput,topGlobalSearch,localSearch].filter(Boolean)) {
    input.addEventListener('input',() => handleSyncedSearch(input,input === topGlobalSearch ? searchInput : topGlobalSearch));
  }
  attachRowCheckboxListeners();
  selectAllCheckbox.onchange = () => {
    for (const order of displayedOrders) {
      if (selectAllCheckbox.checked) selected.add(String(order._id)); else selected.delete(String(order._id));
    }
    updateSelectionState();
  };
  window.addEventListener('popstate',showOrderFromLocation);
  AM.phone.addEventListener('change',() => {
    if (!loaded) return;
    if (AM.phone.matches) renderMobileOrders();
    else renderOrders(displayedOrders);
    updateSelectionState();
  });
  if (detailId) {
    AM.setHeader('Order details','Loading order details',closeOrderDetails);
    main.classList.add('am-details-main');
    document.body.classList.add('am-order-open');
  }
  renderTabs();
  fetchOrders();
  if (detailId) void loadOrderDetails(detailId);
  let press, longPressed = false, x, y;
  cards.addEventListener('pointerdown', event => {
    const node = event.target.closest('[data-card-id]');
    if (!node || event.target.closest('button,a')) return;
    longPressed = false;
    x = event.clientX; y = event.clientY;
    press = setTimeout(() => { longPressed = true; toggleSelection(node.dataset.cardId); },500);
  });
  cards.addEventListener('pointermove',event => { if (Math.abs(x-event.clientX)>10 || Math.abs(y-event.clientY)>10) clearTimeout(press); });
  for (const type of ['pointerup','pointercancel','pointerleave']) cards.addEventListener(type,() => clearTimeout(press));
  cards.addEventListener('contextmenu',event => { if (event.target.closest('[data-card-id]')) event.preventDefault(); });
  cards.addEventListener('click',event => {
    const node = event.target.closest('[data-card-id]');
    if (!node || event.target.closest('button,a')) return;
    if (longPressed) { longPressed = false; return; }
    if (selected.size) toggleSelection(node.dataset.cardId); else openOrderDetails(node.dataset.cardId);
  });
  document.addEventListener('click',event => {
    const button = event.target.closest('[data-order-action]');
    if (!button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const key = button.dataset.orderAction, id = button.dataset.id, order = findOrder(id);
    event.preventDefault();
    button.closest('.am-sheet[open]')?.close();
    const actions = {
      primary:() => AM.orderStage(order) === 'unpaid' ? checkOrderPayment(order) : updateOrderStatus(id,actionsByStage[AM.orderStage(order)]?.[2]),
      details:() => openOrderDetails(id),back:closeOrderDetails,more:() => orderMenu(order),invoice:() => sendInvoiceEmail(id),
      cancel:() => openCancelOrderModal(id),refunded:() => markRefunded(order),select:() => toggleSelection(id),deselect:deselectAll,export:exportOrdersCSV,print:printSelectedOrders,
      delete:bulkDeleteOrders,refresh:fetchOrders,all:() => switchFilterTab('all'),
      copy:async () => {
        try { await navigator.clipboard.writeText(AM.orderCode(order)); AdminToast.show('Order number copied.'); }
        catch { AdminToast.show('Could not copy the order number.','error'); }
      },
      reset:() => { filters = {start:'',end:'',payment:'',sort:'newest'}; searchInput.value = topGlobalSearch.value = localSearch.value = ''; applyFilterAndRender(); },
      previous:() => goToPage(page - 1),next:() => goToPage(page + 1),
      'bulk-status':() => AM.openSheet('Change order status',['Confirmed','Dispatched','Delivered','Cancelled'].map(value =>
        '<button type="button" class="am-sheet-row" data-order-action="bulk-' + value + '">' + value + '</button>').join(''))
    };
    if (['bulk-Confirmed','bulk-Dispatched','bulk-Delivered','bulk-Cancelled'].includes(key)) bulkSetOrderStatus(key.slice(5)); else actions[key]?.();
  });
  document.addEventListener('keydown',event => {
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return;
    event.preventDefault();
    if (AM.phone.matches) document.querySelector('.am-search-button').click(); else topGlobalSearch?.focus();
  });
}
document.addEventListener('DOMContentLoaded',initOrders);


    function exportOrdersCSV() {
      const selected = getSelectedRows();
      if (selected.length === 0) return;

      const headers = ['Order ID', 'Date', 'Customer Name', 'Email', 'Phone', 'Items Count', 'Total Price', 'Payment Method', 'Payment Status', 'Fulfillment Status'];
      const rows = selected.map(o => {
        const raw = o.raw || {};
        const items = Array.isArray(raw.orderItems) ? raw.orderItems.map(i => `${i.name || AM.unavailable} (x${i.qty || 1})`).join('; ') : '1 item';
        return [
          `#AF-${html(o.orderNumber)}`,
          o.date,
          o.customer,
          o.email || '-',
          o.phone || '-',
          items,
          o.total,
          raw.paymentMethod || AM.unavailable,
          payment(raw),
          o.status
        ];
      });
      AdminExport.downloadCSV('orders_export', headers, rows);
    }

    // Bulk Action: Print Selected Orders Invoices
    function printSelectedOrders() {
      const selected = getSelectedRows();
      if (selected.length === 0) return;

      const printWindow = window.open('', '_blank');
      if (!printWindow) { AdminToast.show('Could not open print preview.','error'); return; }
      let printMarkup = `
        <!DOCTYPE html>
        <html>
        <head>
          <title>Order Invoices - Arshith Fresh</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 24px; color: #1e293b; }
            .invoice-card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 20px; margin-bottom: 24px; page-break-inside: avoid; }
            .invoice-header { display: flex; justify-content: space-between; border-bottom: 2px solid #0f7139; padding-bottom: 12px; margin-bottom: 16px; }
            .invoice-brand { color: #0f7139; font-size: 20px; font-weight: 700; }
            table { width: 100%; border-collapse: collapse; margin-top: 12px; }
            th, td { padding: 8px 12px; text-align: left; border-bottom: 1px solid #e2e8f0; font-size: 13px; }
            th { background: #f8fafc; }
            .total-row { font-weight: 700; font-size: 15px; color: #0f7139; }
            @media print { .no-print { display: none; } }
          </style>
        </head>
        <body>
          <div class="no-print" style="margin-bottom: 20px; text-align: right;">
            <button onclick="window.print()" style="padding: 8px 18px; background: #0f7139; color: #fff; border: none; border-radius: 6px; font-weight: bold; cursor: pointer;">🖨️ Print Invoices</button>
          </div>
      `;

      selected.forEach(o => {
        const raw = o.raw || {};
        const items = Array.isArray(raw.orderItems) ? raw.orderItems : [];
        printMarkup += `
          <div class="invoice-card">
            <div class="invoice-header">
              <div>
                <div class="invoice-brand">🌱 Arshith Fresh</div>
                <div style="font-size: 12px; color: #64748b;">100% Pure & Authentic Natural Products</div>
              </div>
              <div style="text-align: right;">
                <div style="font-weight: 700; font-size: 16px;">ORDER #AF-${html(o.orderNumber)}</div>
                <div style="font-size: 12px; color: #64748b;">${html(o.date)}</div>
                <div style="font-size: 12px; font-weight: 600; color: #0f7139;">Status: ${html(o.status)}</div>
              </div>
            </div>
            
            <div style="display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 12px;">
              <div><strong>Customer:</strong> ${html(o.customer)}<br><strong>Phone:</strong> ${html(o.phone || AM.unavailable)}<br><strong>Email:</strong> ${html(o.email || AM.unavailable)}</div>
              <div style="text-align: right;"><strong>Payment:</strong> ${html(raw.paymentMethod || AM.unavailable)}<br><strong>Paid:</strong> ${AM.isPaid(raw) ? 'Yes' : 'No'}</div>
            </div>

            <table>
              <thead>
                <tr>
                  <th>Item</th>
                  <th style="text-align: center;">Qty</th>
                  <th style="text-align: right;">Price</th>
                  <th style="text-align: right;">Total</th>
                </tr>
              </thead>
              <tbody>
                ${items.map(item => `
                  <tr>
                    <td>${html(item.name || AM.unavailable)}</td>
                    <td style="text-align: center;">${qty(item) ?? AM.unavailable}</td>
                    <td style="text-align: right;">₹${item.price || 0}</td>
                    <td style="text-align: right;">₹${(Number(item.price || 0) * Number(item.qty || 1)).toFixed(1)}</td>
                  </tr>
                `).join('')}
                <tr class="total-row">
                  <td colspan="3" style="text-align: right;">Grand Total:</td>
                  <td style="text-align: right;">${o.total}</td>
                </tr>
              </tbody>
            </table>
          </div>
        `;
      });

      printMarkup += `</body></html>`;
      printWindow.document.write(printMarkup);
      printWindow.document.close();
      AdminToast.show(`Opened print preview for ${selected.length} invoice(s)!`, 'info');
    }

    // Bulk Action: Delete Selected Orders

// Shows new orders without a manual refresh. Reloads the list only when the totals changed,
// and never while an order is open, orders are selected or the admin is typing.
let checkingOrders = false;
async function checkNewOrders() {
  if (checkingOrders || document.visibilityState !== 'visible' || !loaded || request || detailId || selected.size) return;
  if (document.querySelector('dialog[open]') || /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName)) return;
  checkingOrders = true;
  try {
    const response = await fetch(API_BASE + '/orders/admin-counts', { cache: 'no-store' });
    if (!response.ok) return;
    const latest = await response.json();
    if (counts && Object.keys(counts).some(key => counts[key] !== latest[key]) && !request && !detailId && !selected.size) await fetchOrders();
  } catch {
    // Offline: the next check tries again.
  } finally {
    checkingOrders = false;
  }
}
setInterval(checkNewOrders, 30000);
document.addEventListener('visibilitychange', checkNewOrders);
