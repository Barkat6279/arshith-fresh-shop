const fs = require('node:fs');
const https = require('node:https');
const os = require('node:os');
const path = require('node:path');
const { app } = require('./server');
const connectDB = require('./config/db');

async function startWifi() {
  const directory = path.join(process.env.LOCALAPPDATA, 'ArshithFresh', 'wifi');
  const { host, port } = JSON.parse(fs.readFileSync(path.join(directory, 'server.json'), 'utf8'));
  const interfaces = Object.values(os.networkInterfaces()).flat();
  const privateAddress = /^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(host);
  if (!privateAddress || !interfaces.some(entry => !entry.internal && entry.address === host)) {
    throw new Error('The configured Wi-Fi address is unavailable.');
  }
  const server = https.createServer({
    key: fs.readFileSync(path.join(directory, 'server-key.pem')),
    cert: fs.readFileSync(path.join(directory, 'server-cert.pem')),
    minVersion: 'TLSv1.2'
  }, app);
  await connectDB({ autoCreate: false, autoIndex: false });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, resolve);
  });
  console.log('ARSHITH Fresh Wi-Fi backend listening on ' + host + ':' + port);
}

startWifi().catch(error => {
  const reason = error.code === 'EADDRINUSE' ? 'Wi-Fi port is already in use.'
    : 'Check the Wi-Fi address, TLS files and MongoDB connection.';
  console.error(reason);
  process.exit(1);
});
