const authService = require('../services/authService');

async function register(req, res) {
  const { token, user } = await authService.register(req.body);
  res.status(201).json({ token, user });
}

async function login(req, res) {
  const { token, user } = await authService.login(req.body);
  res.json({ token, user });
}

function me(req, res) {
  res.json({ user: req.user });
}

module.exports = { register, login, me };
