import AppError from "../utils/AppError.js";

export function requireRole(role) {
  return function authorizeRole(req, _res, next) {
    if (req.user?.role !== role) {
      return next(new AppError(403, "You do not have permission to perform this action"));
    }
    next();
  };
}

export const adminOnly = requireRole("admin");
export const responderOnly = requireRole("responder");
