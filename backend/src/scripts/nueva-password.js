const bcrypt = require('bcrypt');
const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
});

async function resetearPassword() {
  const NUEVA_PASSWORD = 'Password123'; 
  
  try {
    console.log('🔐 Generando nuevo hash para:', NUEVA_PASSWORD);
    
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(NUEVA_PASSWORD, salt);
    
    console.log('✅ Hash generado:', hash);
    
    // Actualizar TODOS los usuarios
    const result = await pool.query(
      'UPDATE Usuario SET contrasena = $1',
      [hash]
    );
    
    console.log(`✅ ${result.rowCount} usuarios actualizados`);
    console.log(`🔑 Contraseña para todos: "${NUEVA_PASSWORD}"`);
    
    await pool.end();
  } catch (error) {
    console.error('❌ Error:', error);
    await pool.end();
  }
}

resetearPassword();