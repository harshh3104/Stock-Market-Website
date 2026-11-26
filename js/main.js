const BUSINESS_NAME = "Upanishad Investdemy";
const REDIRECT_AFTER_SECONDS = 3;

let buyModal = null;
let paymentInProgress = false;

document.querySelectorAll("[data-buy]").forEach(function (el) {
  el.addEventListener("click", function (e) {
    e.preventDefault();

    const modalEl = document.getElementById("buyModal");

    if (!modalEl || typeof bootstrap === "undefined") {
      alert("Please open the registration form to enter your details.");
      return;
    }

    buyModal = buyModal || new bootstrap.Modal(modalEl);
    buyModal.show();
  });
});

const buyForm = document.getElementById("buyForm");

if (buyForm) {
  buyForm.addEventListener("submit", async function (e) {
    e.preventDefault();

    if (paymentInProgress) return;

    const name = document.getElementById("bName").value.trim();
    const phone = document.getElementById("bPhone").value.trim();
    const email = document.getElementById("bEmail").value.trim();
    const err = document.getElementById("bErr");

    if (name.length < 2) {
      err.textContent = "Enter your full name.";
      return;
    }

    if (!/^[6-9]\d{9}$/.test(phone)) {
      err.textContent = "Enter a valid 10-digit mobile number.";
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      err.textContent = "Enter a valid email.";
      return;
    }

    err.textContent = "";

    if (buyModal) buyModal.hide();

    await openCheckout({ name, phone, email });
  });
}

async function openCheckout(user) {
  if (paymentInProgress) return;

  if (typeof Razorpay === "undefined") {
    alert("Payment window could not load. Please check your internet and try again.");
    return;
  }

  paymentInProgress = true;

  try {
    // Create the ₹99 order on the Netlify server.
    const orderResponse = await fetch(
      "/.netlify/functions/create-order",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: user.name,
          email: user.email,
          phone: user.phone
        })
      }
    );

    const order = await orderResponse.json();

    if (
      !orderResponse.ok ||
      !order.orderId ||
      !order.keyId ||
      order.amount !== 9900 ||
      order.currency !== "INR"
    ) {
      throw new Error(order.error || "Could not start payment.");
    }

    const options = {
      key: order.keyId,
      amount: order.amount,
      currency: order.currency,
      order_id: order.orderId,
      name: BUSINESS_NAME,
      description: "Swing & Momentum Masterclass",
      prefill: {
        name: user.name,
        email: user.email,
        contact: user.phone
      },
      notes: {
        name: user.name,
        email: user.email,
        phone: user.phone
      },
      theme: { color: "#27C2F5" },

      handler: async function (response) {
        try {
          // Verify the Checkout signature and payment status on the server.
          const verifyResponse = await fetch(
            "/.netlify/functions/verify-payment",
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                orderId: response.razorpay_order_id,
                paymentId: response.razorpay_payment_id,
                signature: response.razorpay_signature
              })
            }
          );

          const verification = await verifyResponse.json();

          if (!verifyResponse.ok || verification.verified !== true) {
            throw new Error(
              verification.error ||
              "The payment has not yet been confirmed."
            );
          }

          // Save the payment ID only after server verification succeeds.
          sessionStorage.setItem(
            "paymentId",
            verification.paymentId
          );

          sessionStorage.setItem(
            "orderId",
            verification.orderId
          );

          showSuccessThenRedirect();
        } catch (error) {
          console.error("Verification issue:", error);

          alert(
            "We couldn't confirm your payment yet. " +
            "Please do not pay again immediately. " +
            "Contact support with your payment ID: " +
            (response.razorpay_payment_id || "not available")
          );

          paymentInProgress = false;
        }
      },

      modal: {
        ondismiss: function () {
          paymentInProgress = false;
        }
      }
    };

    const rzp = new Razorpay(options);

    rzp.on("payment.failed", function (response) {
      paymentInProgress = false;

      const description =
        response.error && response.error.description
          ? response.error.description
          : "Please try again.";

      alert("Payment failed: " + description);
    });

    rzp.open();
  } catch (error) {
    console.error("Checkout setup failed:", error);

    alert(
      "Unable to start payment. Please try again later. " +
      "If this continues, contact support."
    );

    paymentInProgress = false;
  }
}

// Preserve the existing three-second success animation.
function showSuccessThenRedirect() {
  let left = REDIRECT_AFTER_SECONDS;
  const box = document.createElement("div");

  box.setAttribute("role", "status");

  box.style.cssText =
    "position:fixed;inset:0;z-index:99999;display:flex;" +
    "align-items:center;justify-content:center;flex-direction:column;" +
    "gap:12px;background:#04130C;color:#F2FBF5;text-align:center;" +
    "padding:24px;font-family:system-ui,sans-serif";

  box.innerHTML =
    '<div style="width:84px;height:84px;border-radius:50%;' +
    'background:#C6FF1A;color:#06140C;display:grid;place-items:center;' +
    'font-size:48px;font-weight:800">✓</div>' +
    '<h2 style="margin:8px 0 0;font-size:28px">Payment successful</h2>' +
    '<p style="margin:0;font-size:18px;color:#A5C4B3">' +
    'You will be redirected in <b id="rdSec" ' +
    'style="color:#C6FF1A">' + left + '</b> seconds…</p>' +
    '<a href="payment-success.html" ' +
    'style="color:#C6FF1A;font-weight:700">Go now</a>';

  document.body.appendChild(box);

  const timer = setInterval(function () {
    left--;

    const seconds = document.getElementById("rdSec");

    if (seconds) {
      seconds.textContent = Math.max(left, 0);
    }

    if (left <= 0) {
      clearInterval(timer);
      window.location.href = "payment-success.html";
    }
  }, 1000);
}
