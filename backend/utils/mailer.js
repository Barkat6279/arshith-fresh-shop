// One place that sends every email.
// With BREVO_API_KEY, email goes over HTTPS, which works on Render's Free plan (it blocks normal SMTP email).
// Without it, email goes through Gmail SMTP with EMAIL_USER and EMAIL_PASS (paid plans and local use).
const nodemailer = require('nodemailer');
const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';
const setting = name => String(process.env[name] || '').trim();
const mailConfigured = () => !!setting('EMAIL_USER') && !!(setting('BREVO_API_KEY') || setting('EMAIL_PASS'));

function parseAddress(value) {
  const match = /^\s*"?([^"<]*?)"?\s*<([^<>]+)>\s*$/.exec(String(value || ''));
  if (!match) return { email: String(value || '').trim() };
  return match[1] ? { name: match[1].slice(0, 70), email: match[2].trim() } : { email: match[2].trim() };
}
const escapeHtml = text => String(text).replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);

async function sendWithBrevo(mail) {
  const send = () => fetch(BREVO_URL, {
    method: 'POST',
    headers: { 'api-key': setting('BREVO_API_KEY'), 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: 'Arshith Fresh', ...parseAddress(mail.from || setting('EMAIL_USER')) },
      to: String(mail.to).split(',').filter(part => part.trim()).map(parseAddress),
      ...(mail.replyTo && { replyTo: parseAddress(mail.replyTo) }),
      subject: mail.subject,
      // Brevo always needs an HTML body.
      htmlContent: mail.html || '<p>' + escapeHtml(mail.text || '').replace(/\n/g, '<br>') + '</p>',
      ...(mail.text && { textContent: mail.text })
    }),
    signal: AbortSignal.timeout(10000)
  });
  // A dropped connection gets one more try. A refusal or a slow answer does not.
  const response = await send().catch(async error => {
    if (error.name !== 'TypeError') throw error;
    await new Promise(resolve => setTimeout(resolve, 700));
    return send();
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    // The code and status explain the problem without logging the key or the customer's address.
    const error = Error('Email service refused the message (' + response.status + (result.code ? ', ' + String(result.code).slice(0, 60) : '') + ')');
    console.warn('[Email Service] ' + error.message);
    throw error;
  }
  return { messageId: result.messageId };
}

// Same shape as a Nodemailer transport, so callers only need sendMail().
function createMailer(smtpOptions = {}) {
  if (setting('BREVO_API_KEY')) return { sendMail: sendWithBrevo };
  return nodemailer.createTransport({
    service: 'gmail', connectionTimeout: 7000, greetingTimeout: 7000, socketTimeout: 10000, ...smtpOptions,
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
  });
}
module.exports = { createMailer, mailConfigured };
