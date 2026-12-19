function errorMiddleware(err, req, res, next) {
  console.error(`[API Error] ${req.method} ${req.originalUrl}:`, err.message);

  if (err.name === 'CastError') {
    return res.status(400).json({ message: `Invalid identifier format for ${err.path}.` });
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    return res.status(409).json({ message: `A record with that ${field} already exists.` });
  }

  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ message: details.join(' ') });
  }

  const statusCode = err.statusCode || 500;
  return res.status(statusCode).json({
    message: statusCode >= 500 ? 'Internal server error. Please try again.' : err.message,
  });
}

module.exports = errorMiddleware;
