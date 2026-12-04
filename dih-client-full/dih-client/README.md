# Dih Client Store

Simple paid download page for the Dih Client Minecraft mod.

## Setup on Render

1. Push this whole folder to GitHub
2. In Render → New Web Service → connect the repo
3. **Root Directory**: leave empty **or** set to `src` (both work)
4. **Build Command**: `npm install`
5. **Start Command**: `node server.js`
6. Add environment variable:
   - Key: `STRIPE_SECRET_KEY`
   - Value: your Stripe secret key (`sk_live_...` or `sk_test_...`)

## Local test

```bash
cp .env.example .env
# put your Stripe test key in .env
npm install
npm start
```

Open http://localhost:3000
