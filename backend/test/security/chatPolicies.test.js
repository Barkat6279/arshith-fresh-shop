const test = require('node:test'), assert = require('node:assert');
const Faq = require('../../models/Faq'), BotSettings = require('../../models/BotSettings');
const chat = require('../../utils/chatEngine'), data = require('../../data/faqData');
require('mongoose').set('bufferCommands', false); // no database here: product lookups fail at once
const wrong = /7[- ]day|within 7 days|1,000|cashfree|pan-india|across india|19,000|WELCOME10|SUPER079|SAVE\d\d|where eligible|3 to 5 business days to your/i;
const query = value => ({ sort: () => query(value), lean: async () => value });

test('no chat answer disagrees with the policy pages', async t => {
  for (const item of data) assert.doesNotMatch(item.answer, wrong, item.question);
  t.mock.method(Faq, 'find', () => query([])); t.mock.method(BotSettings, 'findOne', () => query(null)); chat.invalidateFaqCache();
  for (const question of ['Returns & Cancellations', 'What is your return policy?', 'Can I return a product?', 'Is cash on delivery available?', 'Which payment methods are supported?', 'Payment Help', 'Offers & Discounts', 'Are there any current offers?', 'How do I apply a coupon?', 'How do I request a refund?', 'What if I received the wrong product?']) {
    const { reply } = await chat.processUserMessage(question);
    assert.doesNotMatch(reply, wrong, question);
    if (/return|wrong/i.test(question)) assert.match(reply, /within 24 hours/, question);
  }
});

test('old saved answers are replaced, an answer edited by the admin is kept', async t => {
  const old = 'We support 100% secure, RBI-compliant online payments via Razorpay & Cashfree:';
  const question = 'Can I return a product?';
  const original = 'Unopened items in original sealed condition with tags intact can be returned within 7 days of delivery. If an item arrived damaged or opened during transit, you do not even need to return it—simply share a photo on WhatsApp at **+91 9945676029** and we will process an immediate free replacement or refund.';
  t.mock.method(Faq, 'find', () => query([{ question, answer: original }, { question: 'Which payment methods are supported?', answer: old + ' edited by admin' }]));
  t.mock.method(BotSettings, 'findOne', () => query({ storePolicies: { freeShippingThreshold: 1000, deliveryTimeDays: '3 to 5 business days', returnWindowDays: 7 } }));
  chat.invalidateFaqCache();
  const saved = await chat.getFaqs();
  assert.equal(saved[0].answer, data.find(item => item.question === question).answer);
  assert.equal(saved[1].answer, old + ' edited by admin');
  assert.equal((await chat.getBotSettings()).storePolicies.freeShippingThreshold, 2000);
});
