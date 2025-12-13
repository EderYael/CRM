const express = require('express');
const router = express.Router();
const db = require('../config/database');
const bcrypt = require('bcrypt'); 

// GET - Obtener todos los empleados
router.get('/', async (req, res) => {
  try {
    const result = await db.query(`
      SELECT 
        e.*,
        u.nombre,
        u.apellidopaterno,
        u.apellidomaterno,
        u.correo,
        u.telefono,
        u.estado as usuarioestado,
        -- Solo el rol activo actual
        r.nombrerol as rol_activo,
        r.idrol as idrol_activo
      FROM empleado e
      JOIN usuario u ON e.idempleado = u.idempleado
      LEFT JOIN empleado_rol er ON e.idempleado = er.idempleado AND er.activo = true
      LEFT JOIN rol r ON er.idrol = r.idrol
      WHERE u.tipo = 'Empleado'
      ORDER BY e.idempleado
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error al obtener empleados:', error);
    res.status(500).json({ error: 'Error al obtener empleados' });
  }
});

// PUT - Actualizar empleado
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
      contrasena, 
      telefono,
      fechacontratacion,
      salariobase,
      departamento,
      puesto,
      numeroempleado,
      fechanacimiento,
      direccion,
      estadocivil,
      contactoemergencia,
      telefonoemergencia,
      estado
    } = req.body;

    console.log('📤 Datos recibidos para actualizar:', req.body);

    // 1. Actualizar tabla empleado
    await client.query(
      `UPDATE empleado 
       SET fechacontratacion = $1, salariobase = $2, departamento = $3, puesto = $4, 
           numeroempleado = $5, fechanacimiento = $6, direccion = $7, estadocivil = $8,
           contactoemergencia = $9, telefonoemergencia = $10
       WHERE idempleado = $11`,
      [fechacontratacion, salariobase, departamento, puesto, numeroempleado,
       fechanacimiento, direccion, estadocivil, contactoemergencia, telefonoemergencia, id]
    );

    // 2. Actualizar tabla usuario
    let usuarioQuery = '';
    let usuarioParams = [];
    
    if (contrasena) {
      // Si se proporciona nueva contraseña, encriptarla
      const salt = await bcrypt.genSalt(10);
      const contrasenaHash = await bcrypt.hash(contrasena, salt);
      
      usuarioQuery = `UPDATE usuario 
                     SET apellidopaterno = $1, apellidomaterno = $2, nombre = $3, 
                         correo = $4, contrasena = $5, telefono = $6, estado = $7
                     WHERE idempleado = $8`;
      usuarioParams = [apellidopaterno, apellidomaterno, nombre, correo, 
                      contrasenaHash, telefono, estado, id];
    } else {
      // Si no se cambia la contraseña, no actualizarla
      usuarioQuery = `UPDATE usuario 
                     SET apellidopaterno = $1, apellidomaterno = $2, nombre = $3, 
                         correo = $4, telefono = $5, estado = $6
                     WHERE idempleado = $7`;
      usuarioParams = [apellidopaterno, apellidomaterno, nombre, correo, 
                      telefono, estado, id];
    }

    await client.query(usuarioQuery, usuarioParams);

    await client.query('COMMIT');

    res.json({ 
      mensaje: 'Empleado actualizado exitosamente',
      idEmpleado: id
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error al actualizar empleado:', error);
    
    if (error.code === '23505') {
      return res.status(400).json({ error: 'El correo o número de empleado ya está registrado' });
    }
    
    res.status(500).json({ error: 'Error al actualizar empleado: ' + error.message });
  } finally {
    client.release();
  }
});

// PUT - Asignar rol a empleado (VERSIÓN CORREGIDA)
// PUT - Asignar rol a empleado (VERSIÓN CORREGIDA - REEMPLAZA TODO ESTE ENDPOINT)
router.put('/:id/rol', async (req, res) => {
  const client = await db.connect();
  
  try {
    console.log('🔍 Asignando rol - Datos recibidos:', req.body);
    console.log('🔍 PARAMS:', req.params);
    
    await client.query('BEGIN');
    
    const { id } = req.params;
    const { idRol, idrol } = req.body;

    const rolId = idRol || idrol;
    console.log('🎯 ID Rol extraído:', rolId);

    if (!rolId) {
      return res.status(400).json({ 
        error: 'El ID del rol es requerido'
      });
    }

    const rolIdNumero = Number(rolId);
    
    if (isNaN(rolIdNumero) || rolIdNumero <= 0) {
      return res.status(400).json({ 
        error: 'El ID del rol debe ser un número válido mayor a 0'
      });
    }

    console.log(`🎯 Asignando rol ${rolIdNumero} al empleado ${id}`);

    // 1. Validaciones básicas
    const empleadoCheck = await client.query(
      'SELECT idempleado FROM empleado WHERE idempleado = $1',
      [id]
    );

    if (empleadoCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Empleado no encontrado' });
    }

    const rolCheck = await client.query(
      'SELECT idrol, nombrerol FROM rol WHERE idrol = $1',
      [rolIdNumero]
    );

    if (rolCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Rol no encontrado' });
    }

    console.log(`✅ Validaciones pasadas - Empleado: ${id}, Rol: ${rolCheck.rows[0].nombrerol}`);

    // 2. Primero desactivar cualquier rol activo
    await client.query(
      'UPDATE empleado_rol SET activo = false WHERE idempleado = $1 AND activo = true',
      [id]
    );

    // 3. Verificar si ya existe un registro para este rol (¡ESTA ES LA LÍNEA QUE DEBES CAMBIAR!)
    const registroExistente = await client.query(
      'SELECT COUNT(*) as existe FROM empleado_rol WHERE idempleado = $1 AND idrol = $2',
      [id, rolIdNumero]
    );

    let result;
    
    if (registroExistente.rows[0].existe > 0) {
      // 4A. Si existe, ACTUALIZARLO a activo
      console.log('🔄 Actualizando registro existente a activo');
      result = await client.query(
        `UPDATE empleado_rol 
         SET activo = true, fechaasignacion = CURRENT_TIMESTAMP
         WHERE idempleado = $1 AND idrol = $2
         RETURNING idempleado, idrol, activo, fechaasignacion`,
        [id, rolIdNumero]
      );
    } else {
      // 4B. Si no existe, INSERTAR nuevo
      console.log('🆕 Insertando nuevo registro');
      result = await client.query(
        `INSERT INTO empleado_rol (idempleado, idrol, activo, fechaasignacion) 
         VALUES ($1, $2, true, CURRENT_TIMESTAMP)
         RETURNING idempleado, idrol, activo, fechaasignacion`,
        [id, rolIdNumero]
      );
    }

    // 5. Limpiar registros inactivos (opcional)
    await client.query(
      'DELETE FROM empleado_rol WHERE idempleado = $1 AND activo = false',
      [id]
    );

    await client.query('COMMIT');

    console.log('✅ Rol asignado exitosamente:', result.rows[0]);

    res.json({ 
      mensaje: 'Rol asignado exitosamente',
      idEmpleado: parseInt(id),
      idRol: rolIdNumero,
      rolAsignado: rolCheck.rows[0].nombrerol,
      registro: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ Error al asignar rol:', error);
    
    if (error.code === '23505') {
      return res.status(400).json({ 
        error: 'Error de duplicado en la base de datos',
        detalle: error.detail
      });
    }
    
    res.status(500).json({ 
      error: 'Error interno del servidor al asignar rol',
      detalles: error.message,
      code: error.code
    });
  } finally {
    client.release();
  }
});

// PUT - Desactivar empleado
router.put('/:id/desactivar', async (req, res) => {
  try {
    const { id } = req.params;
    
    await db.query(
      'UPDATE usuario SET estado = false WHERE idempleado = $1',
      [id]
    );

    res.json({ 
      mensaje: 'Empleado desactivado exitosamente',
      idEmpleado: id
    });
  } catch (error) {
    console.error('Error al desactivar empleado:', error);
    res.status(500).json({ error: 'Error al desactivar empleado' });
  }
});

// GET - Obtener empleado por ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.query(`
      SELECT 
        e.*,
        u.nombre,
        u.apellidopaterno,
        u.apellidomaterno,
        u.correo,
        u.telefono,
        u.estado as usuarioestado
      FROM empleado e
      JOIN usuario u ON e.idempleado = u.idempleado
      WHERE e.idempleado = $1 AND u.tipo = 'Empleado'
    `, [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Empleado no encontrado' });
    }
    
    // Obtener roles del empleado
    const rolesResult = await db.query(`
      SELECT r.* 
      FROM empleado_rol er
      JOIN rol r ON er.idrol = r.idrol
      WHERE er.idempleado = $1 AND er.activo = true
    `, [id]);
    
    const empleado = {
      ...result.rows[0],
      roles: rolesResult.rows
    };
    
    res.json(empleado);
  } catch (error) {
    console.error('Error al obtener empleado:', error);
    res.status(500).json({ error: 'Error al obtener empleado' });
  }
});

// POST - Crear empleado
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
      fechacontratacion,
      salariobase,
      departamento,
      puesto,
      numeroempleado,
      fechanacimiento,
      direccion,
      estadocivil,
      contactoemergencia,
      telefonoemergencia
    } = req.body;

    // 🔐 ENCRIPTAR LA CONTRASEÑA
    const salt = await bcrypt.genSalt(10);
    const contrasenaHash = await bcrypt.hash(contrasena, salt);
    console.log('🔐 Contraseña encriptada para:', correo);

    // 1. Insertar en tabla empleado
    const empleadoResult = await client.query(
      `INSERT INTO empleado 
       (fechacontratacion, salariobase, departamento, puesto, numeroempleado, 
        fechanacimiento, direccion, estadocivil, contactoemergencia, telefonoemergencia) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING idempleado`,
      [fechacontratacion, salariobase, departamento, puesto, numeroempleado,
       fechanacimiento, direccion, estadocivil, contactoemergencia, telefonoemergencia]
    );

    const idEmpleado = empleadoResult.rows[0].idempleado;

    // 2. Insertar en tabla usuario CON CONTRASEÑA ENCRIPTADA
    const usuarioResult = await client.query(
      `INSERT INTO usuario 
       (apellidopaterno, apellidomaterno, nombre, correo, contrasena, telefono, tipo, idempleado) 
       VALUES ($1, $2, $3, $4, $5, $6, 'Empleado', $7)
       RETURNING idusuario`,
      [apellidopaterno, apellidomaterno, nombre, correo, contrasenaHash, telefono, idEmpleado]
      // ↑ Cambiar 'contrasena' por 'contrasenaHash'
    );

    await client.query('COMMIT');

    res.status(201).json({
      mensaje: 'Empleado creado exitosamente',
      idEmpleado: idEmpleado,
      idUsuario: usuarioResult.rows[0].idusuario
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error al crear empleado:', error);
    
    if (error.code === '23505') {
      return res.status(400).json({ error: 'El correo o número de empleado ya está registrado' });
    }
    
    res.status(500).json({ error: 'Error al crear empleado' });
  } finally {
    client.release();
  }
});

// DELETE - Remover rol de empleado
router.delete('/:id/roles/:idRol', async (req, res) => {
  try {
    const { id, idRol } = req.params;
    
    await db.query(
      'UPDATE empleado_rol SET activo = false WHERE idempleado = $1 AND idrol = $2',
      [id, idRol]
    );

    res.json({ mensaje: 'Rol removido exitosamente' });
  } catch (error) {
    console.error('Error al remover rol:', error);
    res.status(500).json({ error: 'Error al remover rol' });
  }
});

module.exports = router;