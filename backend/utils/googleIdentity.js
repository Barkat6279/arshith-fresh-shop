const crypto = require('node:crypto');
const { fail } = require('./securePayment');
let cache;
async function verifyGoogleIdentity(token) {
  const audience = process.env.GOOGLE_CLIENT_ID;
  if (!audience) fail(503, 'GOOGLE_IDENTITY_NOT_CONFIGURED');
  if (typeof token !== 'string' || token.length > 8192) fail(401, 'GOOGLE_ID_TOKEN_REQUIRED');
  const parts = token.split('.');
  if (parts.length !== 3) fail(401, 'INVALID_GOOGLE_ID_TOKEN');
  let header, payload;
  try { header = JSON.parse(Buffer.from(parts[0], 'base64url')); payload = JSON.parse(Buffer.from(parts[1], 'base64url')); } catch (_) { fail(401, 'INVALID_GOOGLE_ID_TOKEN'); }
  if (header.alg !== 'RS256' || !header.kid) fail(401, 'INVALID_GOOGLE_ID_TOKEN');
  if (!cache || cache.expires < Date.now()) {
    const response = await fetch('https://www.googleapis.com/oauth2/v3/certs', { signal: AbortSignal.timeout(5000) });
    if (!response.ok) fail(503, 'IDENTITY_PROVIDER_UNAVAILABLE');
    cache = { keys: (await response.json()).keys, expires: Date.now() + 300000 };
  }
  const jwk = cache.keys.find(key => key.kid === header.kid && key.kty === 'RSA');
  if (!jwk || !crypto.verify('RSA-SHA256', Buffer.from(parts[0] + '.' + parts[1]), crypto.createPublicKey({ key: jwk, format: 'jwk' }), Buffer.from(parts[2], 'base64url'))
      || !['accounts.google.com', 'https://accounts.google.com'].includes(payload.iss)
      || payload.aud !== audience || !Number.isSafeInteger(payload.exp) || payload.exp <= Date.now() / 1000
      || !payload.sub || !payload.email || payload.email_verified !== true) fail(401, 'INVALID_GOOGLE_ID_TOKEN');
  return payload;
}
module.exports = { verifyGoogleIdentity };
