# Dih Client digital store

A small Node/Express storefront for a €10 Minecraft mod download, with Stripe card checkout and PayPal.

## Before launch

1. Have a parent/guardian or another legally eligible adult set up and manage the Stripe and PayPal merchant accounts if you are under the providers' minimum age. Do not enter real card details into test mode.
2. Put your own mod file at `private/Dih-Client-Mod.jar` (or change `PRODUCT_FILE` in `.env`). The file is deliberately outside `public`, so visitors cannot download it before paying.
3. Copy `.env.example` to `.env` and add your Stripe and PayPal credentials. Keep `.env` private; never publish it or commit it to Git.
4. Set `BASE_URL` to your real HTTPS website address.
5. Install and run:
   ```bash
   npm install
   npm start
   ```
6. Test with Stripe test keys and PayPal Sandbox first. Configure the Stripe webhook endpoint as `https://YOUR-DOMAIN/api/stripe-webhook` for `checkout.session.completed`.
7. When everything is tested, switch to live credentials and set `PAYPAL_MODE=live`.

## Domain

Register `DihClient.com` (if available) through a domain registrar, then point its DNS to your hosting provider and configure HTTPS. A project folder does not automatically create or register a `.com` domain.

## Important production notes

- The example keeps download grants in memory and they disappear on server restart. Use a persistent database for a real public store.
- Add your contact details, privacy policy, refund policy, terms, and accurate compatibility/version information before accepting payments.
- Make sure you own or have permission to sell and distribute the mod and any included assets.
- The Stripe success endpoint checks the Stripe session directly; PayPal captures and validates the completed EUR 10.00 transaction on the server.
