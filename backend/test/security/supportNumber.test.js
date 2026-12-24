const test = require('node:test'), assert = require('node:assert');
const Faq = require('../../models/Faq'), BotSettings = require('../../models/BotSettings');
const chat = require('../../utils/chatEngine');
const query = value => ({ sort: () => query(value), lean: async () => value });

test('chat shows one current support number, also from older saved answers', async t => {
  t.mock.method(Faq, 'find', () => query([{ question: 'q', answer: 'Call +91 9945676029 / +91 8618471424 or WhatsApp **+91 9945676029**' }]));
  t.mock.method(BotSettings, 'findOne', () => query({ storePolicies: { supportPhone: '+91 9945676029', whatsappUrl: 'https://api.whatsapp.com/send/?phone=919945676029&text=Hi' } }));
  chat.invalidateFaqCache();
  assert.equal((await chat.getFaqs())[0].answer, 'Call +91 8618471424 or WhatsApp **+91 8618471424**');
  const { storePolicies } = await chat.getBotSettings();
  assert.equal(storePolicies.supportPhone, '+91 8618471424');
  assert.match(storePolicies.whatsappUrl, /phone=918618471424&/);
});
