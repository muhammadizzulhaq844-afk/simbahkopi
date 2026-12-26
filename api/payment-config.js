const { paymentConfig } = require("./_lib");

module.exports = (req, res) => {
  const { status, body } = paymentConfig();
  res.setHeader("Cache-Control", "no-store");
  res.status(status).json(body);
};
