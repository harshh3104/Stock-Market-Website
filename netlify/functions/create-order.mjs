export default async (req) => {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  };

  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({ error: "Method not allowed" }),
      { status: 405, headers }
    );
  }

  try {
    const { RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET } = process.env;

    if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
      console.error("Razorpay environment variables are missing");
      return new Response(
        JSON.stringify({ error: "Payment configuration is missing." }),
        { status: 500, headers }
      );
    }

    const { name, email, phone } = await req.json();

    if (
      typeof name !== "string" ||
      name.trim().length < 2 ||
      typeof email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof phone !== "string" ||
      !/^[6-9][0-9]{9}$/.test(phone)
    ) {
      return new Response(
        JSON.stringify({
          error: "Please provide a valid name, email and 10-digit Indian mobile number.",
        }),
        { status: 400, headers }
      );
    }

    const credentials = Buffer.from(
      `${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`
    ).toString("base64");

    const response = await fetch(
      "https://api.razorpay.com/v1/orders",
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${credentials}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
        amount: 9900,
        currency: "INR",
        receipt: `masterclass_${Date.now()}`,        
          notes: {
            customer_name: name.trim().slice(0, 100),
            customer_email: email.trim().slice(0, 150),
            customer_phone: phone,
          },
        }),
      }
    );

    const result = await response.json();

    if (!response.ok) {
      console.error(
        "Razorpay order creation failed:",
        response.status,
        result.error?.code || "Unknown error"
      );
      return new Response(
        JSON.stringify({
          error: "Could not create payment order. Please try again.",
        }),
        { status: 502, headers }
      );
    }

    if (!result.id || result.amount !== 9900 || result.currency !== "INR") {
      console.error("Razorpay returned an unexpected order response");
      return new Response(
        JSON.stringify({
          error: "Invalid order response from payment provider.",
        }),
        { status: 502, headers }
      );
    }

    return new Response(
      JSON.stringify({
        orderId: result.id,
        amount: result.amount,
        currency: result.currency,
        keyId: RAZORPAY_KEY_ID,
      }),
      { status: 200, headers }
    );
  } catch (error) {
    console.error("Create order error:", error.message);
    return new Response(
      JSON.stringify({
        error: "Unable to start payment. Please try again.",
      }),
      { status: 500, headers }
    );
  }
};
