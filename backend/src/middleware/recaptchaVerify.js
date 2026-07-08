export const verifyCaptcha = async (req, res, next) => {
  const { captchaToken } = req.body;

  if (!captchaToken) {
    return res
      .status(400)
      .json({ success: false, message: "Captcha token is required" });
  }

  try {
    const secretKey = process.env.RECAPTCHA_SECRET_KEY;
    if (!secretKey) {
      console.error("RECAPTCHA_SECRET_KEY not set in .env");
      return res
        .status(500)
        .json({ success: false, message: "Captcha secret not configured" });
    }

    const captchaRes = await fetch(process.env.RECAPTHA_GOOGLE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `secret=${secretKey}&response=${captchaToken}`,
    });
    const data = await captchaRes.json();

    if (!data.success) {
      return res
        .status(400)
        .json({ success: false, message: "Captcha verification failed" });
    }

    // CAPTCHA passed, continue to login controller
    next();
  } catch (err) {
    console.error("Captcha verification error:", err);
    return res
      .status(500)
      .json({ success: false, message: "Captcha verification error" });
  }
};
