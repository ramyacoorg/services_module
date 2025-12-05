const { queryDatabase } = require('./src/db/pgConnection');

async function run() {
  const res = await queryDatabase(`
    SELECT column_name 
    FROM information_schema.columns
    WHERE table_name = 'otp_logs';
  `);

  console.log("Columns in otp_logs:", res);
}

run();
