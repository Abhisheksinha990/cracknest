// Express 4 does not catch rejected promises from async route handlers.
// Without this, one failing DB call (e.g. an invalid ObjectId) becomes an
// unhandled rejection and crashes the whole Node process.
// This forwards async errors to the Express error handler instead.
const Layer = require('express/lib/router/layer');

Layer.prototype.handle_request = function handle(req, res, next) {
  const fn = this.handle;
  if (fn.length > 3) return next();
  try {
    const ret = fn(req, res, next);
    if (ret && typeof ret.catch === 'function') ret.catch(next);
  } catch (err) {
    next(err);
  }
};
