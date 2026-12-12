require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function runSchema() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');

  try {
    await pool.query(sql);
    console.log('✅ Tabelas criadas/verificadas com sucesso no Neon!');
  } catch (err) {
    console.error('❌ Erro ao executar schema.sql:', err);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

runSchema();