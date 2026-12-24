export default function errorHandler(err, _req, res, next) {
  const isDuplicateKeyError = err.code === 11000;
  const statusCode = isDuplicateKeyError
    ? 409
    : Number(err.statusCode ?? err.status) || 500;
  const message =
    isDuplicateKeyError
      ? "A record with this value already exists"
      : statusCode >= 500 && process.env.NODE_ENV !== "development"
        ? "Internal server error"
        : err.message || "Internal server error";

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
