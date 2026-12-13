// Container entry point. If no JWT_SECRET was given, makes a random one and keeps it in /data, so
// that logins and QR tickets still work after a restart.
const { randomBytes } = require('node:crypto');
const { readFileSync, writeFileSync } = require('node:fs');

if (!process.env.JWT_SECRET) {
  const file = '/data/jwt-secret';
  try {
    writeFileSync(file, randomBytes(48).toString('hex'), { flag: 'wx', mode: 0o600 });
  } catch (err) {
    if (err.code !== 'EEXIST') throw err;
  }
  process.env.JWT_SECRET = readFileSync(file, 'utf8');
}

require('./dist/server.js');
