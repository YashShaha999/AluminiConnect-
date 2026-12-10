export function escapeRegExp(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function makeInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function isSafeHttpUrl(value = '') {
  const trimmed = String(value || '').trim();
  if (!trimmed) return true;
  return /^https?:\/\/.+/i.test(trimmed);
}

/**
 * Recursively strips MongoDB operator keys (starting with '$' or containing '.')
 * from untrusted request payloads/queries to block NoSQL injection.
 */
export function sanitizeMongoOperators(input) {
  if (Array.isArray(input)) {
    return input.map(sanitizeMongoOperators);
  }
  if (input && typeof input === 'object' && !(input instanceof Date)) {
    const clean = {};
    for (const [key, val] of Object.entries(input)) {
      if (key.startsWith('$') || key.includes('.')) {
        continue;
      }
      clean[key] = sanitizeMongoOperators(val);
    }
    return clean;
  }
  return input;
}

export function sanitizeRequestMiddleware(req, _res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeMongoOperators(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizeMongoOperators(req.query);
  }
  next();
}

const LOGIN_WINDOW_MS = 5 * 60 * 1000;
const MAX_LOGIN_FAILURES = 5;
const OTP_WINDOW_MS = 10 * 60 * 1000;
const MAX_OTP_REQUESTS = 5;

const failedLoginStore = new Map();
const otpRequestStore = new Map();

function pruneOldTimestamps(timestamps, windowMs, now) {
  const cutoff = now - windowMs;
  return timestamps.filter((t) => t > cutoff);
}

export function isLoginBlocked(identifier, now = Date.now()) {
  const key = String(identifier || '').trim().toLowerCase();
  if (!key) return false;
  const recent = pruneOldTimestamps(failedLoginStore.get(key) || [], LOGIN_WINDOW_MS, now);
  if (recent.length === 0) {
    failedLoginStore.delete(key);
    return false;
  }
  failedLoginStore.set(key, recent);
  return recent.length >= MAX_LOGIN_FAILURES;
}

export function recordFailedLogin(identifier, now = Date.now()) {
  const key = String(identifier || '').trim().toLowerCase();
  if (!key) return 0;
  const recent = pruneOldTimestamps(failedLoginStore.get(key) || [], LOGIN_WINDOW_MS, now);
  recent.push(now);
  failedLoginStore.set(key, recent);
  return recent.length;
}

export function clearFailedLogins(identifier) {
  const key = String(identifier || '').trim().toLowerCase();
  if (key) failedLoginStore.delete(key);
}

export function checkOtpThrottle(email, now = Date.now()) {
  const key = String(email || '').trim().toLowerCase();
  if (!key) return false;
  const recent = pruneOldTimestamps(otpRequestStore.get(key) || [], OTP_WINDOW_MS, now);
  if (recent.length >= MAX_OTP_REQUESTS) {
    otpRequestStore.set(key, recent);
    return true;
  }
  recent.push(now);
  otpRequestStore.set(key, recent);
  return false;
}

export function clearRateLimits() {
  failedLoginStore.clear();
  otpRequestStore.clear();
}
