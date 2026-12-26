const { midtransWebhook } = require("./_lib");

module.exports = (req, res) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    res.status(405).json({ error: "Metode tidak diizinkan." });
    return;
  }

  const { status, body } = midtransWebhook(req);
  res.status(status).json(body);
};
