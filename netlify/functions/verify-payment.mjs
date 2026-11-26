
import crypto from "node:crypto";

const json = (statusCode, data) => ({
  statusCode,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(data),
});

export const handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return json(405, { verified: false, message: "Method not allowed." });
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    return json(500, {
      verified: false,
      message: "Payment configuration is missing.",
    });
  }

  let body;

  try {
    body = JSON.parse(event.body || "{}");
  } catch {
    return json(400, { verified: false, message: "Invalid request." });
  }

  const { orderId, paymentId, signature } = body;

  if (
    typeof orderId !== "string" ||
    !/^order_[A-Za-z0-9]+$/.test(orderId) ||
    typeof paymentId !== "string" ||
    !/^pay_[A-Za-z0-9]+$/.test(paymentId) ||
    typeof signature !== "string" ||
    !/^[a-fA-F0-9]{64}$/.test(signature)
  ) {
    return json(400, {
      verified: false,
      message: "Payment details are invalid.",
    });
  }

  // Verify Razorpay's checkout signature before any capture attempt.
  const expectedSignature = crypto
    .createHmac("sha256", keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest();

  const receivedSignature = Buffer.from(signature, "hex");

  if (
    receivedSignature.length !== expectedSignature.length ||
    !crypto.timingSafeEqual(receivedSignature, expectedSignature)
  ) {
    return json(400, {
      verified: false,
      message: "Payment signature verification failed.",
    });
  }

  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const apiHeaders = {
    Authorization: `Basic ${auth}`,
    "Content-Type": "application/json",
  };

  const fetchPayment = async () => {
    const response = await fetch(
      `https://api.razorpay.com/v1/payments/${paymentId}`,
      { headers: apiHeaders }
    );

    if (!response.ok) {
      throw new Error("Unable to fetch payment from Razorpay.");
    }

    return response.json();
  };

  try {
    let payment = await fetchPayment();

    // Confirm this payment belongs to this order and is exactly ₹99.
    if (
      payment.id !== paymentId ||
      payment.order_id !== orderId ||
      payment.amount !== 9900 ||
      payment.currency !== "INR"
    ) {
      return json(400, {
        verified: false,
        message: "Payment does not match the expected order.",
      });
    }

    // Capture only after signature and payment details are verified.
    if (payment.status === "authorized") {
      const captureResponse = await fetch(
        `https://api.razorpay.com/v1/payments/${paymentId}/capture`,
        {
          method: "POST",
          headers: apiHeaders,
          body: JSON.stringify({
            amount: 9900,
            currency: "INR",
          }),
        }
      );

      // Re-fetch even if capture returned an error, because an automatic
      // capture may have completed at the same time.
      payment = await fetchPayment();

      if (
        payment.id !== paymentId ||
        payment.order_id !== orderId ||
        payment.amount !== 9900 ||
        payment.currency !== "INR"
      ) {
        return json(400, {
          verified: false,
          message: "Payment does not match the expected order.",
        });
      }

      if (payment.status !== "captured") {
        console.error("Razorpay capture response:", captureResponse.status);

        return json(409, {
          verified: false,
          status: payment.status,
          message:
            "Payment is not captured yet. Please wait and contact support if the issue continues.",
        });
      }
    }

    if (payment.status !== "captured") {
      return json(409, {
        verified: false,
        status: payment.status,
        message: "Payment is not captured yet.",
      });
    }

    return json(200, {
      verified: true,
      status: "captured",
      paymentId: payment.id,
      orderId: payment.order_id,
      amount: payment.amount,
      currency: payment.currency,
    });
  } catch (error) {
    console.error("Payment verification error:", error.message);

    return json(502, {
      verified: false,
      message: "Could not confirm payment with Razorpay. Please contact support before trying to pay again.",
    });
  }
};
