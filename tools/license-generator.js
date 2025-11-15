#!/usr/bin/env node
// license-generator.js - Tool to generate license keys
// Usage: node tools/license-generator.js <email> <expiryDate> [maxInstances]

import crypto from 'crypto';

const LICENSE_SECRET = 'YOUR_SECRET_KEY_CHANGE_THIS_IN_PRODUCTION'; // Must match LicenseManager.js

function generateLicense(email, expiryDate, maxInstances = 1) {
    const payload = {
        email,
        expiryDate, // ISO date string or null for lifetime
        maxInstances: parseInt(maxInstances),
        createdAt: new Date().toISOString()
    };

    const payloadStr = JSON.stringify(payload);
    const signature = crypto
        .createHmac('sha256', LICENSE_SECRET)
        .update(payloadStr)
        .digest('hex');

    const license = Buffer.from(payloadStr).toString('base64') + '.' + signature;
    return license;
}

// CLI Usage
const args = process.argv.slice(2);

if (args.length < 2) {
    console.log('Usage: node license-generator.js <email> <expiryDate> [maxInstances]');
    console.log('Example: node license-generator.js user@example.com 2025-12-31 1');
    console.log('For lifetime license, use "null" as expiryDate');
    process.exit(1);
}

const [email, expiryDateStr, maxInstances = '1'] = args;
const expiryDate = expiryDateStr === 'null' ? null : expiryDateStr;

const license = generateLicense(email, expiryDate, maxInstances);

console.log('\n=== License Generated ===');
console.log('Email:', email);
console.log('Expiry:', expiryDate || 'Lifetime');
console.log('Max Instances:', maxInstances);
console.log('\nLicense Key:');
console.log(license);
console.log('\n========================\n');
