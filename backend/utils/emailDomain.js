// Finds email addresses that cannot exist because nothing receives mail after the @, such as name@gmial.con.
// Whether the mailbox itself exists is proved by the emailed code.
const dns = require('node:dns').promises;

async function canReceiveMail(email) {
  const domain = email.split('@').pop();
  const missing = error => ['ENOTFOUND', 'ENODATA'].includes(error.code);
  const lookup = (async () => {
    try { return (await dns.resolveMx(domain)).some(server => server.exchange && server.exchange !== '.'); }
    catch (error) { if (!missing(error)) return true; }
    // Without mail servers, mail goes to the domain's own address.
    try { return (await dns.resolve4(domain)).length > 0; }
    catch (error) { return !missing(error); }
  })();
  // A slow or failing lookup never blocks a customer.
  let timer;
  const slow = new Promise(resolve => { timer = setTimeout(resolve, 3000, true); });
  return Promise.race([lookup, slow]).finally(() => clearTimeout(timer));
}
module.exports = { canReceiveMail };
