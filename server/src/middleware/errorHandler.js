export default function errorHandler(err, _req, res, next) {
  const isDuplicateKeyError = err.code === 11000;
  const isValidationError = err.name === "ZodError";
  const statusCode = isDuplicateKeyError
    ? 409
    : isValidationError
      ? 400
      : Number(err.statusCode ?? err.status) || 500;
  const message =
    isDuplicateKeyError
      ? "A record with this value already exists"
      : isValidationError
        ? "Invalid request data"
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
