require("dotenv").config();
const express = require("express");
const path = require("path");
const Stripe = require("stripe");

const app = express();
const PORT = process.env.PORT || 3000;

// Stripe setup
const stripeSecret = process.env.STRIPE_SECRET_KEY;
const stripe = stripeSecret ? new Stripe(stripeSecret) : null;

// Serve static files from /public
app.use(express.static(path.join(__dirname, "public")));
app.use(express.json());

// Create Stripe Checkout session
app.post("/api/create-stripe-checkout", async (req, res) => {
  if (!stripe) {
    return res.status(500).json({ error: "Stripe is not configured. Set STRIPE_SECRET_KEY." });
  }

  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "eur",
            product_data: {
              name: "Dih Client",
              description: "Minecraft 26.2 Fabric mod — Digital download",
            },
            unit_amount: 1000, // €10.00
          },
          quantity: 1,
        },
      ],
      success_url: `${req.headers.origin || "https://dih-client.onrender.com"}/success.html`,
      cancel_url: `${req.headers.origin || "https://dih-client.onrender.com"}/`,
    });

    res.json({ url: session.url });
  } catch (err) {
    console.error("Stripe error:", err.message);
    res.status(500).json({ error: "Could not create checkout session." });
  }
});

// Fallback: serve index.html for root
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`Dih Client store running on port ${PORT}`);
});
