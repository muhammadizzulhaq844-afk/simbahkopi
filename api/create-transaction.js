const { createTransaction } = require("./_lib");

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    res.status(405).json({ error: "Metode tidak diizinkan." });
    return;
  }

  const { status, body } = await createTransaction(req);
  res.setHeader("Cache-Control", "no-store");
  res.status(status).json(body);
};
