// Backend API for generating licenses (keep SECRET_KEY secure on server)
import express from 'express';
import crypto from 'crypto';

const app = express();
app.use(express.json());

const SECRET_KEY = 'YOUR_SECRET_KEY_CHANGE_THIS_IN_PRODUCTION'; // Must match app's key

function generateLicense(email, expiryDate, maxInstances = 1) {
  const payload = {
    email,
    expiryDate,
    maxInstances,
    createdAt: new Date().toISOString()
  };
  
  const payloadStr = JSON.stringify(payload);
  const payloadBase64 = Buffer.from(payloadStr).toString('base64');
  const signature = crypto.createHmac('sha256', SECRET_KEY).update(payloadBase64).digest('hex');
  
  return `${payloadBase64}.${signature}`;
}

app.post('/api/generate-license', (req, res) => {
  const { email, expiryDate, maxInstances } = req.body;
  
  if (!email || !expiryDate) {
    return res.status(400).json({ error: 'Email and expiry date required' });
  }
  
  const license = generateLicense(email, expiryDate, maxInstances || 1);
  res.json({ license, email, expiryDate, maxInstances });
});

app.listen(3000, () => console.log('License API running on port 3000'));
