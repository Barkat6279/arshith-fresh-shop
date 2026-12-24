// Chat answers and settings are saved in the database, and older copies disagree with the policy pages.
// Those exact old texts are replaced by the current ones when read. Anything an admin has edited is kept.
const crypto = require('crypto');
const { withCurrentNumber } = require('./supportNumber');
const fingerprint = text => crypto.createHash('sha256').update(text.trim()).digest('hex').slice(0, 20);

function currentFaqs(saved) {
  const replaced = new Set(require('../data/replacedChatAnswers'));
  const current = new Map(require('../data/faqData').map(item => [item.question, item.answer]));
  return withCurrentNumber(saved).map(item => typeof item.answer === 'string' && replaced.has(fingerprint(item.answer)) && current.has(item.question)
    ? { ...item, answer: current.get(item.question) } : item);
}

function currentSettings(saved) {
  const settings = withCurrentNumber(saved), rules = settings.storePolicies;
  // The untouched starting values: free delivery above 1,000, 3 to 5 days, 7-day returns.
  if (rules && rules.freeShippingThreshold === 1000 && rules.deliveryTimeDays === '3 to 5 business days' && rules.returnWindowDays === 7) {
    Object.assign(rules, { freeShippingThreshold: 2000, deliveryTimeDays: '1 to 2 business days', returnWindowDays: 1 });
  }
  return settings;
}
module.exports = { currentFaqs, currentSettings, fingerprint };
