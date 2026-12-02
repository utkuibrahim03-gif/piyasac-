'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, 'data');
const DATA_FILE = path.join(DATA_DIR, 'listings.json');
const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || '0.0.0.0';
const MAX_BODY = 16 * 1024;
const MAX_PRICE = 1_000_000_000_000;

// Locally, listings are stored in a JSON file. When DATABASE_URL is set
// (for public hosting), PostgreSQL is used so listings survive restarts.
let pool = null;
let databaseReady = Promise.resolve();
if (process.env.DATABASE_URL) {
  const { Pool } = require('pg');
  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.PGSSLMODE === 'disable' ? false : { rejectUnauthorized: false },
    max: 5,
    connectionTimeoutMillis: 10000,
  });
  databaseReady = pool.query(`
    CREATE TABLE IF NOT EXISTS piyasaci_listings (
      id TEXT PRIMARY KEY,
      player_id TEXT NOT NULL,
      brand TEXT NOT NULL,
      model TEXT NOT NULL,
      price NUMERIC(18, 2) NOT NULL CHECK (price > 0),
      created_at TIMESTAMPTZ NOT NULL,
      delete_salt TEXT NOT NULL,
      delete_hash TEXT NOT NULL
    )
  `);
} else {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, '[]\n', 'utf8');
}

function readFileListings() {
  try {
    const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function writeFileListings(listings) {
  const temp = DATA_FILE + '.tmp';
  fs.writeFileSync(temp, JSON.stringify(listings, null, 2) + '\n', 'utf8');
  fs.renameSync(temp, DATA_FILE);
}

async function getListings() {
  await databaseReady;
  if (pool) {
    const result = await pool.query(`
      SELECT id, player_id AS "playerId", brand, model,
             price::float8 AS price, created_at AS "createdAt"
      FROM piyasaci_listings
      ORDER BY created_at DESC
    `);
    return result.rows.map(row => ({
      ...row,
      createdAt: new Date(row.createdAt).toISOString(),
    }));
  }
  return readFileListings().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

async function saveListing(listing) {
  await databaseReady;
  if (pool) {
    await pool.query(`
      INSERT INTO piyasaci_listings
        (id, player_id, brand, model, price, created_at, delete_salt, delete_hash)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    `, [listing.id, listing.playerId, listing.brand, listing.model,
        listing.price, listing.createdAt, listing.deleteSalt, listing.deleteHash]);
  } else {
    const listings = readFileListings();
    listings.push(listing);
    writeFileListings(listings);
  }
}

function sendJson(res, status, value) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(JSON.stringify(value));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (Buffer.byteLength(body) > MAX_BODY) {
        reject(Object.assign(new Error('İstek çok büyük.'), { status: 413 }));
        req.destroy();
      }
    });
    req.on('end', () => {
      try { resolve(JSON.parse(body || '{}')); }
      catch { reject(Object.assign(new Error('Geçersiz JSON.'), { status: 400 })); }
    });
    req.on('error', reject);
  });
}

function cleanText(value, max) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/[<>|\u0000-\u001F]/g, '').slice(0, max);
}

function pinMatches(pin, salt, expectedHash) {
  const actual = crypto.scryptSync(String(pin), salt, 32);
  const expected = Buffer.from(expectedHash, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

async function handleApi(req, res, url) {
  if (req.method === 'GET' && url.pathname === '/api/health') {
    await databaseReady;
    if (pool) await pool.query('SELECT 1');
    return sendJson(res, 200, { ok: true, storage: pool ? 'postgres' : 'local-file' });
  }

  if (req.method === 'GET' && url.pathname === '/api/listings') {
    const listings = await getListings();
    return sendJson(res, 200, { listings });
  }

  if (req.method === 'POST' && url.pathname === '/api/listings') {
    const body = await readBody(req);
    const playerId = cleanText(body.playerId, 32);
    const brand = cleanText(body.brand, 40);
    const model = cleanText(body.model, 50);
    const deleteCode = typeof body.deleteCode === 'string' ? body.deleteCode.trim() : '';
    const price = Number(body.price);

    if (playerId.length < 2) return sendJson(res, 400, { error: 'Oyuncu ID en az 2 karakter olmalı.' });
    if (brand.length < 2) return sendJson(res, 400, { error: 'Marka en az 2 karakter olmalı.' });
    if (model.length < 1) return sendJson(res, 400, { error: 'Model alanı boş olamaz.' });
    if (!Number.isFinite(price) || price <= 0 || price > MAX_PRICE) {
      return sendJson(res, 400, { error: 'Geçerli bir oyun içi fiyat gir.' });
    }
    if (deleteCode.length < 4 || deleteCode.length > 32) {
      return sendJson(res, 400, { error: 'İlan silme kodu 4-32 karakter olmalı.' });
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const deleteHash = crypto.scryptSync(deleteCode, salt, 32).toString('hex');
    const listing = {
      id: crypto.randomUUID(),
      playerId,
      brand,
      model,
      price,
      createdAt: new Date().toISOString(),
      deleteSalt: salt,
      deleteHash,
    };

    await saveListing(listing);
    const { deleteSalt, deleteHash: _hidden, ...publicListing } = listing;
    return sendJson(res, 201, { listing: publicListing });
  }

  const deleteMatch = url.pathname.match(/^\/api\/listings\/([0-9a-f-]+)$/i);
  if (req.method === 'DELETE' && deleteMatch) {
    const body = await readBody(req);
    const deleteCode = typeof body.deleteCode === 'string' ? body.deleteCode.trim() : '';
    await databaseReady;

    if (pool) {
      const selected = await pool.query(
        'SELECT delete_salt, delete_hash FROM piyasaci_listings WHERE id = $1',
        [deleteMatch[1]],
      );
      if (!selected.rowCount) return sendJson(res, 404, { error: 'İlan bulunamadı.' });
      const record = selected.rows[0];
      if (!pinMatches(deleteCode, record.delete_salt, record.delete_hash)) {
        return sendJson(res, 403, { error: 'Silme kodu hatalı.' });
      }
      await pool.query('DELETE FROM piyasaci_listings WHERE id = $1', [deleteMatch[1]]);
    } else {
      const listings = readFileListings();
      const index = listings.findIndex(item => item.id === deleteMatch[1]);
      if (index < 0) return sendJson(res, 404, { error: 'İlan bulunamadı.' });
      if (!pinMatches(deleteCode, listings[index].deleteSalt, listings[index].deleteHash)) {
        return sendJson(res, 403, { error: 'Silme kodu hatalı.' });
      }
      listings.splice(index, 1);
      writeFileListings(listings);
    }

    return sendJson(res, 200, { ok: true });
  }

  return sendJson(res, 404, { error: 'API adresi bulunamadı.' });
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (url.pathname.startsWith('/api/')) {
    try { await handleApi(req, res, url); }
    catch (error) {
      console.error('API error:', error);
      if (!res.headersSent && !res.destroyed) {
        sendJson(res, error.status || 500, { error: error.status ? error.message : 'Sunucu hatası.' });
      }
    }
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    return res.end('Method Not Allowed');
  }

  // Canonical Turkish landing page: https://www.piyasacilar.com/tr
  if (url.pathname === '/') {
    res.writeHead(302, { Location: '/tr' + url.search, 'Cache-Control': 'no-store' });
    return res.end();
  }

  let requested;
  try {
    requested = (url.pathname === '/tr' || url.pathname === '/tr/')
      ? '/index.html'
      : decodeURIComponent(url.pathname);
  }
  catch { res.writeHead(400); return res.end('Bad Request'); }

  const filePath = path.resolve(PUBLIC_DIR, '.' + requested);
  if (!filePath.startsWith(PUBLIC_DIR + path.sep) && filePath !== path.join(PUBLIC_DIR, 'index.html')) {
    res.writeHead(403); return res.end('Forbidden');
  }
  fs.readFile(filePath, (error, content) => {
    if (error) { res.writeHead(404); return res.end('Not Found'); }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    });
    if (req.method === 'HEAD') return res.end();
    res.end(content);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`PİYASACI hazır: http://localhost:${PORT}`);
  console.log(`Veri deposu: ${pool ? 'PostgreSQL' : 'yerel JSON dosyası'}`);
});

process.on('SIGTERM', async () => {
  if (pool) await pool.end().catch(() => {});
  server.close(() => process.exit(0));
});
