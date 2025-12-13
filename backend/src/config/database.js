const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT || 5432,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// ⭐ TEST DE CONEXIÓN
pool.on('connect', () => {
  console.log('✅ Conectado a la base de datos PostgreSQL');
});

pool.on('error', (err) => {
  console.error('❌ Error inesperado en la base de datos:', err);
  process.exit(-1);
});

// Test inicial de conexión
pool.query('SELECT NOW()', (err, res) => {
  if (err) {
    console.error('❌ ERROR: No se pudo conectar a la base de datos');
    console.error('📋 Detalles:', err.message);
    console.error('💡 Verifica:');
    console.error('   - PostgreSQL está corriendo');
    console.error('   - Las credenciales en .env son correctas');
    console.error('   - La base de datos existe');
  } else {
    console.log('✅ Base de datos conectada:', res.rows[0].now);
    console.log('📊 Base de datos:', process.env.DB_NAME || 'pascontravel');
    console.log('👤 Usuario:', process.env.DB_USER || 'postgres');
  }
});

module.exports = pool;