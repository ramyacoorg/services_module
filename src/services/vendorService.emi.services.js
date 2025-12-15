// src/services/vendorService.emi.services.js
const { Pool } = require('pg');

let db;
function tryRequire(path) {
  try { return require(path); } catch (e) { return null; }
}

// try known project DB exports
db = tryRequire('../db/pgPool') || tryRequire('../db/pgConnection') || tryRequire('../db/pgClient');

if (!db) {
  // fallback to a new Pool using env vars
  db = new Pool();
}

const query = async (text, params) => {
  if (!db) throw new Error('DB client not found (db is null)');
  if (typeof db.query !== 'function') {
    // maybe module exports { pool } or similar
    if (db.pool && typeof db.pool.query === 'function') return db.pool.query(text, params);
    throw new Error('db.query is not a function — check the path require("../db/...")');
  }
  return db.query(text, params);
};

async function insertService(vendorId, serviceName) {
  const q = `INSERT INTO services(vendor_id, service_name) VALUES($1, $2) RETURNING *`;
  const res = await query(q, [vendorId, serviceName]);
  return res.rows[0];
}

async function getServicesByVendor(vendorId) {
  const q = `SELECT id, vendor_id, service_name FROM services WHERE vendor_id = $1 ORDER BY id`;
  const res = await query(q, [vendorId]);
  return res.rows;
}

async function getServicesByIdsAndVendor(vendorId, serviceIds) {
  if (!Array.isArray(serviceIds) || serviceIds.length === 0) {
    return getServicesByVendor(vendorId);
  }
  const params = [vendorId, ...serviceIds];
  const idxs = serviceIds.map((_, i) => `$${i + 2}`).join(', ');
  const q = `SELECT id, vendor_id, service_name FROM services WHERE vendor_id = $1 AND id IN (${idxs}) ORDER BY id`;
  const res = await query(q, params);
  return res.rows;
}

module.exports = {
  insertService,
  getServicesByVendor,
  getServicesByIdsAndVendor
};
