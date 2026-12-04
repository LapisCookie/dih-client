async function loadPayPal() {
  const message = document.getElementById("message");
  try {
    const cfg = await fetch("/api/config").then(r => r.json());
    if (!cfg.paypalClientId) {
      message.textContent = "PayPal checkout will be available when the store owner configures it.";
      return;
    }
    const script = document.createElement("script");
    script.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(cfg.paypalClientId)}&currency=EUR&intent=capture`;
    script.onload = () => {
      paypal.Buttons({
        createOrder: async () => {
          const r = await fetch("/api/paypal-create-order", { method: "POST" });
          const data = await r.json();
          if (!r.ok) throw new Error(data.error || "Could not create PayPal order.");
          return data.id;
        },
        onApprove: async (data) => {
          message.textContent = "Confirming your PayPal payment…";
          const r = await fetch("/api/paypal-capture-order", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId: data.orderID })
          });
          const result = await r.json();
          if (!r.ok) throw new Error(result.error || "Payment confirmation failed.");
          location.href = result.downloadUrl;
        },
        onError: (err) => { console.error(err); message.textContent = "PayPal checkout could not be completed. Please try again."; }
      }).render("#paypal-button-container");
    };
    document.head.appendChild(script);
  } catch (e) { message.textContent = "Could not load PayPal checkout."; }
}
loadPayPal();
