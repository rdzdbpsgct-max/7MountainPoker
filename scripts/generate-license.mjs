// Offline only. Provide the path to a P-256 private key outside this repository.
import { readFileSync } from 'node:fs';
import { createPrivateKey, sign } from 'node:crypto';

const [tier, expiry = '0'] = process.argv.slice(2);
const path = process.env.LICENSE_PRIVATE_KEY_FILE;
if (!path || !['premium', 'pro'].includes(tier) || !/^(0|[0-9]{8})$/.test(expiry)) {
  throw new Error('Set LICENSE_PRIVATE_KEY_FILE and run node scripts/generate-license.mjs premium 0');
}
const key = createPrivateKey(readFileSync(path));
if (key.asymmetricKeyDetails?.namedCurve !== 'prime256v1') throw new Error('Expected P-256');
const payload = ['7MP', tier.toUpperCase(), expiry].join('-');
const signature = sign('sha256', Buffer.from(payload), { key, dsaEncoding: 'ieee-p1363' });
process.stdout.write(payload + '-' + signature.toString('hex').toUpperCase() + '\n');
