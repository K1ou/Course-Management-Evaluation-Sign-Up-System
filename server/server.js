// Express application entry point
const path = require('path');
const fsSync = require('fs');
const fs = fsSync.promises;

// Optional server/.env file; real environment variables always take precedence.
// Must run before any module that reads process.env (e.g. auth/jwt.js).
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const openRoutes = require('./routes/open');
const secureRoutes = require('./routes/secure');
const adminRoutes = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 3000;
// Optional bind address, e.g. HOST=127.0.0.1 when running behind a reverse proxy.
// When unset, Node listens on all interfaces.
const HOST = process.env.HOST;

const DATA_DIR = path.join(__dirname, 'data');
const COLLECTION_FILES = ['courses.json', 'signupSheets.json'];
const CLIENT_DIST = path.join(__dirname, '..', 'client', 'dist');

// ----------------------------------------------------------------------------
// Middleware
// ----------------------------------------------------------------------------

// Behind a reverse proxy, set TRUST_PROXY (e.g. "1") so req.ip is the real client address.
if (process.env.TRUST_PROXY) {
    const value = process.env.TRUST_PROXY;
    app.set('trust proxy', /^\d+$/.test(value) ? Number(value) : value);
}

app.use(helmet());

// Cross-origin access is disabled unless explicit origins are configured,
// e.g. CORS_ORIGIN=https://example.com,https://admin.example.com
const allowedOrigins = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean);
if (allowedOrigins.length > 0) {
    app.use(cors({ origin: allowedOrigins }));
}

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// ----------------------------------------------------------------------------
// API routes
// ----------------------------------------------------------------------------

app.use('/api/open', openRoutes);      // Public endpoints (no authentication)
app.use('/api/secure', secureRoutes);  // Authenticated endpoints (JWT required)
app.use('/api/admin', adminRoutes);    // Admin-only endpoints (JWT + admin role)

// Any other /api path is unknown
app.use('/api', (req, res) => {
    res.status(404).json({ success: false, error: 'API endpoint not found' });
});

// ----------------------------------------------------------------------------
// Static frontend (only the production build is served)
// ----------------------------------------------------------------------------

const clientBuilt = fsSync.existsSync(path.join(CLIENT_DIST, 'index.html'));
if (clientBuilt) {
    app.use(express.static(CLIENT_DIST));
    // Client-side routing fallback; requests for missing files (e.g. /assets/x.js) stay 404
    app.get('*', (req, res, next) => {
        if (path.extname(req.path)) {
            return next();
        }
        res.sendFile(path.join(CLIENT_DIST, 'index.html'));
    });
}

// ----------------------------------------------------------------------------
// Error handling
// ----------------------------------------------------------------------------

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ success: false, error: 'Invalid JSON body' });
    }
    if (err.type === 'entity.too.large') {
        return res.status(413).json({ success: false, error: 'Request body too large' });
    }
    console.error('[ERROR] Unhandled error:', err);
    res.status(500).json({ success: false, error: 'Internal server error' });
});

// ----------------------------------------------------------------------------
// Startup
// ----------------------------------------------------------------------------

// Create the data directory and the collections that may start empty.
// users.json is intentionally not created: it must be provisioned (see README).
const initializeDataFiles = async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    for (const file of COLLECTION_FILES) {
        const filePath = path.join(DATA_DIR, file);
        try {
            await fs.access(filePath);
        } catch {
            console.log(`Creating ${file}...`);
            await fs.writeFile(filePath, JSON.stringify([], null, 2));
        }
    }
};

const startServer = async () => {
    try {
        await initializeDataFiles();

        const onListening = () => {
            console.log(`Server running on http://${HOST || 'localhost'}:${PORT}`);
            console.log(`Data directory: ${DATA_DIR}`);
            console.log('API endpoints:');
            console.log('  /api/open/*   - Public access');
            console.log('  /api/secure/* - JWT authentication required');
            console.log('  /api/admin/*  - Admin privileges required');
            if (!clientBuilt) {
                console.log('client/dist not found: the frontend is not served by this process (use the Vite dev server or run "npm run build" in client/).');
            }
            if (!fsSync.existsSync(path.join(DATA_DIR, 'users.json'))) {
                console.warn('WARNING: server/data/users.json does not exist; no account can log in until it is created.');
            }
        };

        if (HOST) {
            app.listen(PORT, HOST, onListening);
        } else {
            app.listen(PORT, onListening);
        }
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
};

startServer();
