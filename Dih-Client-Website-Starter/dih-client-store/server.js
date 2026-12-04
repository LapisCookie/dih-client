import "dotenv/config";
import express from "express";
import Stripe from "stripe";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORT}`;
const PRODUCT_FILE = path.resolve(__dirname, process.env.PRODUCT_FILE || "./private/Dih-Client-Mod.jar");
const stripe = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null;
const downloads = new Map(); // Use a database for production deployments.

function createDownloadToken(provider, paymentId) {
  const token = crypto.randomBytes(32).toString("hex");
  downloads.set(token, { provider, paymentId, used: false, createdAt: Date.now() });
  return token;
}
function paypalApi() {
  return process.env.PAYPAL_MODE === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";
}
async function paypalToken() {
  const id = process.env.PAYPAL_CLIENT_ID;
  const secret = process.env.PAYPAL_CLIENT_SECRET;
  if (!id || !secret) throw new Error("PayPal is not configured.");
  const auth = Buffer.from(`${id}:${secret}`).toString("base64");
  const r = await fetch(`${paypalApi()}/v1/oauth2/token`, {
    method: "POST",
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials"
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error_description || "PayPal authentication failed.");
  return data.access_token;
}

// Stripe webhook must receive the raw body.
app.post("/api/stripe-webhook", express.raw({ type: "application/json" }), (req, res) => {
  if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) return res.sendStatus(503);
  try {
    stripe.webhooks.constructEvent(req.body, req.headers["stripe-signature"], process.env.STRIPE_WEBHOOK_SECRET);
    res.json({ received: true });
  } catch (e) {
    res.status(400).send(`Webhook signature verification failed: ${e.message}`);
  }
});

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.post("/api/create-stripe-checkout", async (_req, res) => {
  try {
    if (!stripe) return res.status(503).json({ error: "Card payments are not configured yet." });
    const session = await stripe.checkout.sessions.create({
      
managed_payments: { enabled: false },
mode: "payment",
managed_payments: { enabled: false },
line_items: [{
  price_data: {
    currency: "eur",
    product_data: { name: "Dih Client Minecraft Mod" },
    unit_amount: 1000
  },
  quantity: 1
}],

      success_url: `${BASE_URL}/success.html?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${BASE_URL}/?cancelled=1`,
      metadata: { product: "dih-client-mod" }
    });
    res.json({ url: session.url });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Could not start card payment." });
  }
});

app.get("/api/stripe-success", async (req, res) => {
  try {
    if (!stripe) return res.status(503).json({ error: "Stripe is not configured." });
    const session = await stripe.checkout.sessions.retrieve(String(req.query.session_id || ""));
    if (session.payment_status !== "paid" || session.metadata?.product !== "dih-client-mod") {
      return res.status(403).json({ error: "Payment has not been confirmed." });
    }
    const token = createDownloadToken("stripe", session.id);
    res.json({ downloadUrl: `/download/${token}` });
  } catch {
    res.status(400).json({ error: "Could not verify this payment." });
  }
});

app.post("/api/paypal-create-order", async (_req, res) => {
  try {
    const access = await paypalToken();
    const r = await fetch(`${paypalApi()}/v2/checkout/orders`, {
      method: "POST",
      headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        intent: "CAPTURE",
        purchase_units: [{
          reference_id: "dih-client-mod",
          description: "Dih Client Minecraft Mod",
          amount: { currency_code: "EUR", value: "10.00" }
        }]
      })
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.message || "PayPal order creation failed.");
    res.json({ id: data.id });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Could not start PayPal payment." });
  }
});

app.post("/api/paypal-capture-order", async (req, res) => {
  try {
    const orderId = String(req.body.orderId || "");
    if (!orderId) return res.status(400).json({ error: "Missing order ID." });
    const access = await paypalToken();
    const r = await fetch(`${paypalApi()}/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`, {
      method: "POST",
      headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" }
    });
    const data = await r.json();
    const capture = data.purchase_units?.[0]?.payments?.captures?.[0];
    if (!r.ok || data.status !== "COMPLETED" || capture?.status !== "COMPLETED" ||
        capture?.amount?.currency_code !== "EUR" || capture?.amount?.value !== "10.00") {
      return res.status(402).json({ error: "PayPal payment could not be confirmed." });
    }
    const token = createDownloadToken("paypal", orderId);
    res.json({ downloadUrl: `/download/${token}` });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Could not confirm PayPal payment." });
  }
});

app.get("/download/:token", (req, res) => {
  const grant = downloads.get(req.params.token);
  if (!grant || grant.used) return res.status(403).send("This download link is invalid or has already been used.");
  if (!fs.existsSync(PRODUCT_FILE)) return res.status(404).send("The store owner has not added the mod file yet.");
  grant.used = true;
  res.download(PRODUCT_FILE, "Dih-Client-Mod.jar");
});

app.get("/success.html", (_req, res) => res.sendFile(path.join(__dirname, "public", "success.html")));
app.listen(PORT, () => console.log(`Dih Client store running at ${BASE_URL}`));
