function createSession(role, id) {
  return `${role}:${id}`;
}

function requireLogin(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.replace(/^Bearer\s+/i, '').trim();
  const [role, rawId] = token.split(':');
  const id = Number(rawId);

  if (!role || !id) {
    return res.status(401).json({ error: 'Please sign in again.' });
  }

  req.user = { role, id };
  next();
}

function roleOnly(role) {
  return function (req, res, next) {
    if (!req.user || req.user.role !== role) {
      return res.status(403).json({ error: 'Access denied.' });
    }
    next();
  };
}

function logout(req, res) {
  res.json({ message: 'Signed out.' });
}

module.exports = { requireLogin, roleOnly, logout, createSession };