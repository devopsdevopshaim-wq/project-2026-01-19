// Code-signing hook for electron-builder (win.signtoolOptions.sign).
// Placeholder until a certificate exists: with no certificate configured it signs nothing.
//
// To sign with a .pfx file (OV/EV certificate), set before `npm run dist:win`:
//   CRISPIN_CERT_FILE      path to the .pfx
//   CRISPIN_CERT_PASSWORD  its password
//   CRISPIN_TIMESTAMP_URL  optional, default http://timestamp.digicert.com
// signtool.exe comes with the Windows SDK. For Azure Trusted Signing or a cloud HSM,
// replace the body of this function with that provider's signing command.
const { execFileSync } = require('node:child_process');

module.exports = async function sign(config) {
  const file = config.path;
  const cert = process.env.CRISPIN_CERT_FILE;
  if (!cert) {
    console.warn(`  • code signing skipped (no CRISPIN_CERT_FILE): ${file}`);
    return;
  }
  execFileSync('signtool', [
    'sign', '/fd', 'sha256',
    '/tr', process.env.CRISPIN_TIMESTAMP_URL || 'http://timestamp.digicert.com', '/td', 'sha256',
    '/f', cert, '/p', process.env.CRISPIN_CERT_PASSWORD || '',
    file,
  ], { stdio: 'inherit' });
};
