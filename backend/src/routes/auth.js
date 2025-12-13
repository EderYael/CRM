const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');
require('dotenv').config();

// Configuración de PostgreSQL usando variables de entorno
const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,  // ← Cambiado a DB_NAME
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
});

// Probar conexión
pool.connect((err, client, release) => {
  if (err) {
    console.error('❌ Error conectando a PostgreSQL:', err.stack);
  } else {
    console.log('✅ Conexión exitosa a PostgreSQL');
    release();
  }
});

// ============= LOGIN =============
router.post('/login', async (req, res) => {
  const { correo, contrasena } = req.body;

  console.log('📧 Intento de login con:', correo);

  try {
    // Buscar usuario por correo
    const query = 'SELECT * FROM Usuario WHERE correo = $1 AND estado = true';
    const result = await pool.query(query, [correo]);

    if (result.rows.length === 0) {
      console.log('❌ Usuario no encontrado');
      return res.status(401).json({ 
        mensaje: 'Correo o contraseña incorrectos' 
      });
    }

    const usuario = result.rows[0];
    console.log('✅ Usuario encontrado:', usuario.nombre);

    // Verificar contraseña
    const passwordValida = await bcrypt.compare(contrasena, usuario.contrasena);
    
    if (!passwordValida) {
      console.log('❌ Contraseña incorrecta');
      return res.status(401).json({ 
        mensaje: 'Correo o contraseña incorrectos' 
      });
    }

    console.log('✅ Login exitoso para:', usuario.tipo);

    // Actualizar último acceso
    await pool.query(
      'UPDATE Usuario SET ultimoAcceso = CURRENT_TIMESTAMP WHERE idUsuario = $1',
      [usuario.idusuario]
    );

    // Generar token JWT
    const token = jwt.sign(
      { 
        id: usuario.idusuario, 
        tipo: usuario.tipo 
      },
      process.env.JWT_SECRET || 'mi_clave_secreta_super_segura_2024',
      { expiresIn: '24h' }
    );

    // Enviar respuesta exitosa
    res.json({
      mensaje: 'Login exitoso',
      token,
      usuario: {
        id: usuario.idusuario,
        nombre: usuario.nombre,
        apellidoPaterno: usuario.apellidopaterno,
        apellidoMaterno: usuario.apellidomaterno,
        correo: usuario.correo,
        telefono: usuario.telefono,
        tipo: usuario.tipo,
        idCliente: usuario.idcliente,
        idEmpleado: usuario.idempleado
      }
    });

  } catch (error) {
    console.error('❌ Error en login:', error);
    res.status(500).json({ 
      mensaje: 'Error en el servidor',
      error: error.message 
    });
  }
});

// ============= REGISTRO =============
router.post('/registro', async (req, res) => {
  const { nombre, apellidoPaterno, apellidoMaterno, correo, contrasena, telefono } = req.body;

  console.log('📝 Intento de registro:', correo);

  try {
    // Verificar si el correo ya existe
    const existeQuery = 'SELECT * FROM Usuario WHERE correo = $1';
    const existe = await pool.query(existeQuery, [correo]);

    if (existe.rows.length > 0) {
      return res.status(400).json({ 
        mensaje: 'El correo ya está registrado' 
      });
    }

    // Encriptar contraseña
    const salt = await bcrypt.genSalt(10);
    const contrasenaHash = await bcrypt.hash(contrasena, salt);

    // Primero crear el registro en Cliente
    const clienteQuery = `
      INSERT INTO Cliente (fechaNacimiento, direccion, ciudad, pais) 
      VALUES (NULL, NULL, NULL, NULL) 
      RETURNING idCliente
    `;
    const clienteResult = await pool.query(clienteQuery);
    const idCliente = clienteResult.rows[0].idcliente;

    // Luego crear el usuario
    const usuarioQuery = `
      INSERT INTO Usuario 
      (apellidoPaterno, apellidoMaterno, nombre, correo, contrasena, telefono, tipo, idCliente)
      VALUES ($1, $2, $3, $4, $5, $6, 'Cliente', $7)
      RETURNING *
    `;
    
    const usuarioResult = await pool.query(usuarioQuery, [
      apellidoPaterno,
      apellidoMaterno || null,
      nombre,
      correo,
      contrasenaHash,
      telefono || null,
      idCliente
    ]);

    console.log('✅ Usuario registrado exitosamente');

    res.status(201).json({
      mensaje: 'Usuario registrado exitosamente',
      usuario: {
        id: usuarioResult.rows[0].idusuario,
        nombre: usuarioResult.rows[0].nombre,
        correo: usuarioResult.rows[0].correo
      }
    });

  } catch (error) {
    console.error('❌ Error en registro:', error);
    res.status(500).json({ 
      mensaje: 'Error al registrar usuario',
      error: error.message 
    });
  }
});

module.exports = router;