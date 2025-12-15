const db = require('./db/pgPool');  // adjust path if needed

async function fixSequence() {
  try {
    console.log("Fixing services.id auto increment…");

    // 1. Get max ID
    const max = await db.query("SELECT MAX(id) AS max FROM services");
    const maxId = max.rows[0].max || 0;

    // 2. Fix sequence
    await db.query(`SELECT setval('services_id_seq', $1, true)`, [maxId]);

    console.log(`✔ Sequence updated successfully to: ${maxId}`);
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

fixSequence();