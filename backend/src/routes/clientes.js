const express = require('express');
const router = express.Router();
const db = require('../config/database');
const bcrypt = require('bcrypt'); 

// GET - Obtener todos los clientes
router.get('/', async (req, res) => {
  try {
    const query = `
      SELECT 
        c.idcliente as "idCliente",
        c.fechanacimiento as "fechaNacimiento",
        c.direccion,
        c.ciudad,
        c.pais,
        c.documentoidentidad as "documentoIdentidad",
        c.tipodocumento as "tipoDocumento",
        c.nivelfidelidad as "nivelFidelidad",
        c.puntosacumulados as "puntosAcumulados",
        u.idusuario as "idUsuario",
        u.nombre,
        u.apellidopaterno as "ApellidoPaterno",
        u.apellidomaterno as "ApellidoMaterno",
        u.correo,
        u.telefono,
        u.estado as "usuarioEstado"
      FROM cliente c
      INNER JOIN usuario u ON c.idcliente = u.idcliente
      ORDER BY c.fechacreacion DESC
    `;
    
    const result = await db.query(query);
    console.log('✅ Clientes obtenidos:', result.rows.length);
    res.json(result.rows);
  } catch (error) {
    console.error('Error al obtener clientes:', error);
    res.status(500).json({ error: 'Error al obtener clientes' });
  }
});

// GET - Obtener cliente por ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.query(`
      SELECT 
        c.*,
        u.correo,
        u.telefono,
        u.nombre,
        u.apellidopaterno,
        u.apellidomaterno,
        u.estado as usuarioestado
      FROM cliente c
      JOIN usuario u ON c.idcliente = u.idcliente
      WHERE c.idcliente = $1 AND u.tipo = 'Cliente'
    `, [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Cliente no encontrado' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error al obtener cliente:', error);
    res.status(500).json({ error: 'Error al obtener cliente' });
  }
});

// POST - Crear cliente
router.post('/', async (req, res) => {
  const client = await db.connect();
  
  try {
    await client.query('BEGIN');
    
    const { 
      nombre, 
      apellidopaterno, 
      apellidomaterno, 
      correo, 
      contrasena, 
      telefono, 
      fechanacimiento, 
      direccion, 
      ciudad, 
      pais, 
      documentoidentidad, 
      tipodocumento 
    } = req.body;

    // 🔐 ENCRIPTAR LA CONTRASEÑA
    const salt = await bcrypt.genSalt(10);
    const contrasenaHash = await bcrypt.hash(contrasena, salt);
    console.log('🔐 Contraseña encriptada para:', correo);

    // 1. Insertar en tabla cliente
    const clienteResult = await client.query(
      `INSERT INTO cliente 
       (fechanacimiento, direccion, ciudad, pais, documentoidentidad, tipodocumento) 
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING idcliente`,
      [fechanacimiento, direccion, ciudad, pais, documentoidentidad, tipodocumento]
    );

    const idCliente = clienteResult.rows[0].idcliente;

    // Función helper para limpiar fechas
    const limpiarFechas = (data) => {
      const camposFecha = ['fecha_nacimiento', 'fecha_registro', 'fecha_ultima_compra'];
      
      camposFecha.forEach(campo => {
        if (data[campo] === '' || data[campo] === undefined) {
          data[campo] = null;
        }
      });
      
      return data;
    };
    // 2. Insertar en tabla usuario CON CONTRASEÑA ENCRIPTADA
    const usuarioResult = await client.query(
      `INSERT INTO usuario 
       (apellidopaterno, apellidomaterno, nombre, correo, contrasena, telefono, tipo, idcliente) 
       VALUES ($1, $2, $3, $4, $5, $6, 'Cliente', $7)
       RETURNING idusuario`,
      [apellidopaterno, apellidomaterno, nombre, correo, contrasenaHash, telefono, idCliente]
      // ↑ Cambiar 'contrasena' por 'contrasenaHash'
    );

    await client.query('COMMIT');

    res.status(201).json({
      mensaje: 'Cliente creado exitosamente',
      idCliente: idCliente,
      idUsuario: usuarioResult.rows[0].idusuario
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error al crear cliente:', error);
    
    if (error.code === '23505') {
      return res.status(400).json({ error: 'El correo electrónico ya está registrado' });
    }
    
    res.status(500).json({ error: 'Error al crear cliente' });
  } finally {
    client.release();
  }
});

// PUT - Actualizar cliente
router.put('/:id', async (req, res) => {
  const client = await db.connect();
  
  try {
    await client.query('BEGIN');
    
    const { id } = req.params;
    const { 
      nombre, 
      apellidopaterno, 
      apellidomaterno, 
      correo, 
      telefono, 
      fechanacimiento, 
      direccion, 
      ciudad, 
      pais, 
      documentoidentidad, 
      tipodocumento,
      estado,
      contrasena 
    } = req.body;

    const fechaNacimientoLimpia = fechanacimiento === '' || fechanacimiento === undefined 
      ? null 
      : fechanacimiento;

    //Actualizar tabla cliente
    await client.query(
      `UPDATE cliente SET 
       fechanacimiento = $1, direccion = $2, ciudad = $3, pais = $4, 
       documentoidentidad = $5, tipodocumento = $6
       WHERE idcliente = $7`,
      [fechaNacimientoLimpia, direccion, ciudad, pais, documentoidentidad, tipodocumento, id]
    );

    // Actualizar tabla usuario
    let updateQuery = `UPDATE usuario SET 
       apellidopaterno = $1, apellidomaterno = $2, nombre = $3, 
       correo = $4, telefono = $5, estado = $6`;
    
    let params = [apellidopaterno, apellidomaterno, nombre, correo, telefono, estado];
    
    // Si enviaron nueva contraseña, encriptarla y actualizarla
    if (contrasena) {
      const salt = await bcrypt.genSalt(10);
      const contrasenaHash = await bcrypt.hash(contrasena, salt);
      updateQuery += `, contrasena = $7 WHERE idcliente = $8 AND tipo = 'Cliente'`;
      params.push(contrasenaHash, id);
    } else {
      updateQuery += ` WHERE idcliente = $7 AND tipo = 'Cliente'`;
      params.push(id);
    }

    await client.query(updateQuery, params);

    await client.query('COMMIT');

    res.json({ mensaje: 'Cliente actualizado exitosamente' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error al actualizar cliente:', error);
    res.status(500).json({ error: 'Error al actualizar cliente', detalle: error.message });
  } finally {
    client.release();
  }
});

// DELETE - Desactivar cliente
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    await db.query(
      `UPDATE usuario SET estado = false 
       WHERE idcliente = $1 AND tipo = 'Cliente'`,
      [id]
    );

    res.json({ mensaje: 'Cliente desactivado exitosamente' });
  } catch (error) {
    console.error('Error al desactivar cliente:', error);
    res.status(500).json({ error: 'Error al desactivar cliente' });
  }
});

// GET - Obtener reservas de un cliente
router.get('/:id/reservas', async (req, res) => {
  try {
    const { id } = req.params;
    
    const result = await db.query(`
      SELECT 
        r.*,
        p.nombrepaquete,
        p.destino,
        p.duraciondias
      FROM reserva r
      JOIN paqueteturistico p ON r.idpaquete = p.idpaquete
      WHERE r.idcliente = $1
      ORDER BY r.fechareserva DESC
    `, [id]);
    
    res.json(result.rows);
  } catch (error) {
    console.error('Error al obtener reservas del cliente:', error);
    res.status(500).json({ error: 'Error al obtener reservas del cliente' });
  }
});

module.exports = router;