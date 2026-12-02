// Minimal in-memory rate limiter (no external dependency).
// State is per process, which matches the single-instance deployment model of this project.

/**
 * Create a rate-limiting middleware.
 *
 * @param {Object} options
 * @param {number} options.windowMs - Length of the counting window in milliseconds
 * @param {number} options.max - Maximum counted requests per key within the window
 * @param {Function} options.keyGenerator - (req) => string key to count against
 * @param {boolean} [options.skipSuccessful=false] - Do not count responses with status < 400
 * @param {string} [options.message] - Error message returned with HTTP 429
 */
const createRateLimiter = ({ windowMs, max, keyGenerator, skipSuccessful = false, message = 'Too many requests, please try again later' }) => {
    const hits = new Map(); // key -> { count, resetAt }

    // Drop expired entries so the map cannot grow without bound
    const cleanup = setInterval(() => {
        const now = Date.now();
        for (const [key, entry] of hits) {
            if (entry.resetAt <= now) {
                hits.delete(key);
            }
        }
    }, windowMs);
    cleanup.unref();

    return (req, res, next) => {
        const key = keyGenerator(req);
        const now = Date.now();

        let entry = hits.get(key);
        if (!entry || entry.resetAt <= now) {
            entry = { count: 0, resetAt: now + windowMs };
            hits.set(key, entry);
        }

        if (entry.count >= max) {
            res.set('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
            return res.status(429).json({
                success: false,
                error: 'Too many requests',
                message
            });
        }

        entry.count += 1;

        if (skipSuccessful) {
            res.on('finish', () => {
                if (res.statusCode < 400 && entry.count > 0) {
                    entry.count -= 1;
                }
            });
        }

        next();
    };
};

const toPositiveInt = (value, fallback) => {
    const parsed = parseInt(value, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

// Login brute-force protection.
// Defaults: 10 failed attempts per IP + email, and 100 failed attempts per IP, per 15 minutes.
// Successful logins are not counted. Tunable via LOGIN_RATE_LIMIT_MAX / LOGIN_RATE_LIMIT_WINDOW_MS.
const loginWindowMs = toPositiveInt(process.env.LOGIN_RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000);
const loginMax = toPositiveInt(process.env.LOGIN_RATE_LIMIT_MAX, 10);

const loginLimiter = [
    createRateLimiter({
        windowMs: loginWindowMs,
        max: loginMax,
        skipSuccessful: true,
        keyGenerator: (req) => `${req.ip}|${String((req.body && req.body.email) || '').toLowerCase()}`,
        message: 'Too many failed login attempts. Please try again later.'
    }),
    createRateLimiter({
        windowMs: loginWindowMs,
        max: loginMax * 10,
        skipSuccessful: true,
        keyGenerator: (req) => req.ip,
        message: 'Too many failed login attempts from this address. Please try again later.'
    })
];

module.exports = {
    createRateLimiter,
    loginLimiter
};
