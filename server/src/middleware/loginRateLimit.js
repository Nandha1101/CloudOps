export function createLoginRateLimit({
  attemptLimit = 10,
  windowMs = 15 * 60 * 1000,
  maxTrackedIps = 10000,
  now = Date.now
} = {}) {
  const attemptsByIp = new Map();

  return function loginRateLimit(req, res, next) {
    const currentTime = now();

    for (const [ip, record] of attemptsByIp) {
      if (record.resetAt <= currentTime) attemptsByIp.delete(ip);
    }

    const ip = req.ip;
    let record = attemptsByIp.get(ip);
    if (!record || record.resetAt <= currentTime) {
      if (attemptsByIp.size >= maxTrackedIps) {
        attemptsByIp.delete(attemptsByIp.keys().next().value);
      }
      record = { count: 0, resetAt: currentTime + windowMs };
      attemptsByIp.set(ip, record);
    }

    record.count += 1;
    if (record.count > attemptLimit) {
      const retryAfterSeconds = Math.ceil((record.resetAt - currentTime) / 1000);
      res.set("Retry-After", String(retryAfterSeconds));
      return res.status(429).json({
        success: false,
        message: "Too many login attempts. Please try again later."
      });
    }

    res.once("finish", () => {
      if (res.statusCode < 400) {
        record.count = Math.max(0, record.count - 1);
        if (record.count === 0) attemptsByIp.delete(ip);
      }
    });

    next();
  };
}

export default createLoginRateLimit();
