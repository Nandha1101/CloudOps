export default function errorHandler(err, _req, res, next) {
  const statusCode = Number(err.statusCode ?? err.status) || 500;
  const message = statusCode >= 500 ? "Internal server error" : err.message;

  if (statusCode >= 500) {
    console.error(err);
  }

  if (res.headersSent) {
    return next(err);
  }

  res.status(statusCode).json({
    success: false,
    message
  });
}
