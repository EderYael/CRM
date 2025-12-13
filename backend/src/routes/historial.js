const express = require('express');
const router = express.Router();
const db = require('../config/database');

// GET - Obtener todo el historial con filtros opcionales
router.get('/', async (req, res) => {
  try {
    const { 
      reserva_id, 
      accion, 
      fecha_inicio, 
      fecha_fin, 
      usuario_id,
      cliente_id,
      limit = 100,
      offset = 0
    } = req.query;

    let query = `
      SELECT 
        h.idhistorial as id,
        h.idreserva as reserva_id,
        h.idusuario as usuario_id,
        h.accion as tipo_accion,
        h.descripcion,
        h.fechacambio as fecha_accion,
        h.datosanteriores as detalles_json,
        r.codigoreserva as codigo_reserva,
        u.nombre || ' ' || u.apellidopaterno || ' ' || COALESCE(u.apellidomaterno, '') as nombre_usuario,
        c.nombre || ' ' || c.apellidopaterno as nombre_cliente,
        p.nombrepaquete as nombre_paquete,
        r.estado as estado_reserva
      FROM historialreserva h
      INNER JOIN reserva r ON h.idreserva = r.idreserva
      LEFT JOIN usuario u ON h.idusuario = u.idusuario
      LEFT JOIN cliente cli ON r.idcliente = cli.idcliente
      LEFT JOIN usuario c ON cli.idcliente = c.idcliente
      LEFT JOIN paqueteturistico p ON r.idpaquete = p.idpaquete
      WHERE 1=1
    `;

    const params = [];
    let paramCount = 1;

    if (reserva_id) {
      query += ` AND h.idreserva = $${paramCount}`;
      params.push(reserva_id);
      paramCount++;
    }

    if (accion) {
      query += ` AND h.accion = $${paramCount}`;
      params.push(accion);
      paramCount++;
    }

    if (fecha_inicio) {
      query += ` AND h.fechacambio >= $${paramCount}`;
      params.push(fecha_inicio);
      paramCount++;
    }

    if (fecha_fin) {
      query += ` AND h.fechacambio <= $${paramCount}`;
      params.push(fecha_fin);
      paramCount++;
    }

    if (usuario_id) {
      query += ` AND h.idusuario = $${paramCount}`;
      params.push(usuario_id);
      paramCount++;
    }

    if (cliente_id) {
      query += ` AND r.idcliente = $${paramCount}`;
      params.push(cliente_id);
      paramCount++;
    }

    query += ` ORDER BY h.fechacambio DESC LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
    params.push(limit, offset);

    const result = await db.query(query, params);
    
    const historialProcesado = result.rows.map(row => ({
      ...row,
      detalles_json: row.detalles_json ? (typeof row.detalles_json === 'string' ? JSON.parse(row.detalles_json) : row.detalles_json) : null
    }));

    console.log(`✅ Historial obtenido: ${historialProcesado.length} registros`);
    res.json(historialProcesado);
  } catch (error) {
    console.error('Error al obtener historial:', error);
    res.status(500).json({ error: 'Error al obtener historial', detalle: error.message });
  }
});

// GET - Obtener historial de una reserva específica
router.get('/reserva/:idReserva', async (req, res) => {
  try {
    const { idReserva } = req.params;

    const query = `
      SELECT 
        h.idhistorial as id,
        h.idreserva as reserva_id,
        h.idusuario as usuario_id,
        h.accion as tipo_accion,
        h.descripcion,
        h.fechacambio as fecha_accion,
        h.datosanteriores as detalles_json,
        r.codigoreserva as codigo_reserva,
        u.nombre || ' ' || u.apellidopaterno || ' ' || COALESCE(u.apellidomaterno, '') as nombre_usuario,
        r.estado as estado_reserva
      FROM historialreserva h
      INNER JOIN reserva r ON h.idreserva = r.idreserva
      LEFT JOIN usuario u ON h.idusuario = u.idusuario
      WHERE h.idreserva = $1
      ORDER BY h.fechacambio DESC
    `;

    const result = await db.query(query, [idReserva]);
    
    const historialProcesado = result.rows.map(row => ({
      ...row,
      detalles_json: row.detalles_json ? (typeof row.detalles_json === 'string' ? JSON.parse(row.detalles_json) : row.detalles_json) : null
    }));

    console.log(`✅ Historial de reserva ${idReserva}: ${historialProcesado.length} registros`);
    res.json(historialProcesado);
  } catch (error) {
    console.error('Error al obtener historial de reserva:', error);
    res.status(500).json({ error: 'Error al obtener historial de reserva', detalle: error.message });
  }
});

// GET - Obtener historial por cliente
router.get('/cliente/:idCliente', async (req, res) => {
  try {
    const { idCliente } = req.params;

    const query = `
      SELECT 
        h.idhistorial as id,
        h.idreserva as reserva_id,
        h.idusuario as usuario_id,
        h.accion as tipo_accion,
        h.descripcion,
        h.fechacambio as fecha_accion,
        h.datosanteriores as detalles_json,
        r.codigoreserva as codigo_reserva,
        u.nombre || ' ' || u.apellidopaterno || ' ' || COALESCE(u.apellidomaterno, '') as nombre_usuario,
        p.nombrepaquete as nombre_paquete,
        r.estado as estado_reserva
      FROM historialreserva h
      INNER JOIN reserva r ON h.idreserva = r.idreserva
      LEFT JOIN usuario u ON h.idusuario = u.idusuario
      LEFT JOIN paqueteturistico p ON r.idpaquete = p.idpaquete
      WHERE r.idcliente = $1
      ORDER BY h.fechacambio DESC
    `;

    const result = await db.query(query, [idCliente]);
    
    const historialProcesado = result.rows.map(row => ({
      ...row,
      detalles_json: row.detalles_json ? (typeof row.detalles_json === 'string' ? JSON.parse(row.detalles_json) : row.detalles_json) : null
    }));

    console.log(`✅ Historial de cliente ${idCliente}: ${historialProcesado.length} registros`);
    res.json(historialProcesado);
  } catch (error) {
    console.error('Error al obtener historial del cliente:', error);
    res.status(500).json({ error: 'Error al obtener historial del cliente', detalle: error.message });
  }
});

// POST - Crear nuevo registro en el historial
router.post('/', async (req, res) => {
  try {
    const { 
      idReserva, 
      idUsuario, 
      accion, 
      descripcion, 
      datosAnteriores = null,
      userAgent = null,
      ipAddress = null
    } = req.body;

    if (!idReserva || !idUsuario || !accion || !descripcion) {
      return res.status(400).json({ 
        error: 'Faltan campos requeridos: idReserva, idUsuario, accion, descripcion' 
      });
    }

    const query = `
      INSERT INTO historialreserva 
      (idreserva, idusuario, accion, descripcion, datosanteriores, useragent, ipaddress)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING 
        idhistorial as id,
        idreserva as reserva_id,
        idusuario as usuario_id,
        accion as tipo_accion,
        descripcion,
        fechacambio as fecha_accion,
        datosanteriores as detalles_json
    `;

    const datosAnterioresString = datosAnteriores ? JSON.stringify(datosAnteriores) : null;

    const result = await db.query(query, [
      idReserva,
      idUsuario,
      accion,
      descripcion,
      datosAnterioresString,
      userAgent,
      ipAddress
    ]);

    const registro = {
      ...result.rows[0],
      detalles_json: result.rows[0].detalles_json ? JSON.parse(result.rows[0].detalles_json) : null
    };

    console.log(`✅ Registro de historial creado: ID ${registro.id}`);
    res.status(201).json({
      mensaje: 'Registro de historial creado exitosamente',
      registro
    });
  } catch (error) {
    console.error('Error al crear registro de historial:', error);
    res.status(500).json({ error: 'Error al crear registro de historial', detalle: error.message });
  }
});

// GET - Obtener estadísticas del historial
router.get('/estadisticas', async (req, res) => {
  try {
    const { fecha_inicio, fecha_fin } = req.query;

    let whereClause = 'WHERE 1=1';
    const params = [];
    let paramCount = 1;

    if (fecha_inicio) {
      whereClause += ` AND h.fechacambio >= $${paramCount}`;
      params.push(fecha_inicio);
      paramCount++;
    }

    if (fecha_fin) {
      whereClause += ` AND h.fechacambio <= $${paramCount}`;
      params.push(fecha_fin);
      paramCount++;
    }

    const query = `
      SELECT 
        COUNT(*) as total_registros,
        COUNT(DISTINCT h.idreserva) as total_reservas_afectadas,
        COUNT(DISTINCT h.idusuario) as total_usuarios_activos,
        COUNT(CASE WHEN h.accion LIKE '%Creación%' THEN 1 END) as total_creaciones,
        COUNT(CASE WHEN h.accion = 'Cambio de Estado' THEN 1 END) as total_cambios_estado,
        COUNT(CASE WHEN h.accion = 'Modificación' THEN 1 END) as total_modificaciones,
        COUNT(CASE WHEN h.accion LIKE '%Pago%' THEN 1 END) as total_pagos,
        COUNT(CASE WHEN h.accion LIKE '%Cancelación%' THEN 1 END) as total_cancelaciones,
        MIN(h.fechacambio) as fecha_primer_registro,
        MAX(h.fechacambio) as fecha_ultimo_registro
      FROM historialreserva h
      ${whereClause}
    `;

    const result = await db.query(query, params);

    const tiposQuery = `
      SELECT 
        h.accion as tipo_accion,
        COUNT(*) as cantidad
      FROM historialreserva h
      ${whereClause}
      GROUP BY h.accion
      ORDER BY cantidad DESC
    `;

    const tiposResult = await db.query(tiposQuery, params);

    const usuariosQuery = `
      SELECT 
        u.nombre || ' ' || u.apellidopaterno as nombre_usuario,
        COUNT(h.idhistorial) as total_acciones
      FROM historialreserva h
      LEFT JOIN usuario u ON h.idusuario = u.idusuario
      ${whereClause}
      GROUP BY u.idusuario, nombre_usuario
      ORDER BY total_acciones DESC
      LIMIT 10
    `;

    const usuariosResult = await db.query(usuariosQuery, params);

    console.log('✅ Estadísticas del historial obtenidas');
    res.json({
      resumen: result.rows[0],
      tipos_accion: tiposResult.rows,
      usuarios_mas_activos: usuariosResult.rows
    });
  } catch (error) {
    console.error('Error al obtener estadísticas:', error);
    res.status(500).json({ error: 'Error al obtener estadísticas', detalle: error.message });
  }
});

// GET - Exportar historial a CSV
router.get('/exportar', async (req, res) => {
  try {
    const { 
      reserva_id, 
      accion, 
      fecha_inicio, 
      fecha_fin, 
      usuario_id 
    } = req.query;

    let query = `
      SELECT 
        h.idhistorial,
        r.codigoreserva,
        h.accion,
        h.descripcion,
        h.fechacambio,
        u.nombre || ' ' || u.apellidopaterno as usuario,
        c.nombre || ' ' || c.apellidopaterno as cliente,
        p.nombrepaquete,
        r.estado
      FROM historialreserva h
      INNER JOIN reserva r ON h.idreserva = r.idreserva
      LEFT JOIN usuario u ON h.idusuario = u.idusuario
      LEFT JOIN cliente cli ON r.idcliente = cli.idcliente
      LEFT JOIN usuario c ON cli.idcliente = c.idcliente
      LEFT JOIN paqueteturistico p ON r.idpaquete = p.idpaquete
      WHERE 1=1
    `;

    const params = [];
    let paramCount = 1;

    if (reserva_id) {
      query += ` AND h.idreserva = $${paramCount}`;
      params.push(reserva_id);
      paramCount++;
    }

    if (accion) {
      query += ` AND h.accion = $${paramCount}`;
      params.push(accion);
      paramCount++;
    }

    if (fecha_inicio) {
      query += ` AND h.fechacambio >= $${paramCount}`;
      params.push(fecha_inicio);
      paramCount++;
    }

    if (fecha_fin) {
      query += ` AND h.fechacambio <= $${paramCount}`;
      params.push(fecha_fin);
      paramCount++;
    }

    if (usuario_id) {
      query += ` AND h.idusuario = $${paramCount}`;
      params.push(usuario_id);
      paramCount++;
    }

    query += ` ORDER BY h.fechacambio DESC`;

    const result = await db.query(query, params);

    const headers = [
      'ID', 
      'Código Reserva', 
      'Acción', 
      'Descripción', 
      'Fecha', 
      'Usuario', 
      'Cliente', 
      'Paquete', 
      'Estado Reserva'
    ];
    
    let csv = headers.join(',') + '\n';
    
    result.rows.forEach(row => {
      csv += [
        row.idhistorial,
        row.codigoreserva,
        `"${row.accion}"`,
        `"${row.descripcion.replace(/"/g, '""')}"`,
        row.fechacambio,
        `"${row.usuario || ''}"`,
        `"${row.cliente || ''}"`,
        `"${row.nombrepaquete || ''}"`,
        row.estado
      ].join(',') + '\n';
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=historial_${Date.now()}.csv`);
    res.send(csv);

    console.log(`✅ Historial exportado: ${result.rows.length} registros`);
  } catch (error) {
    console.error('Error al exportar historial:', error);
    res.status(500).json({ error: 'Error al exportar historial', detalle: error.message });
  }
});

// GET - Buscar en el historial
router.get('/buscar', async (req, res) => {
  try {
    const { termino, limit = 50 } = req.query;

    if (!termino) {
      return res.status(400).json({ error: 'Se requiere un término de búsqueda' });
    }

    const query = `
      SELECT 
        h.idhistorial as id,
        h.idreserva as reserva_id,
        h.idusuario as usuario_id,
        h.accion as tipo_accion,
        h.descripcion,
        h.fechacambio as fecha_accion,
        h.datosanteriores as detalles_json,
        r.codigoreserva as codigo_reserva,
        u.nombre || ' ' || u.apellidopaterno as nombre_usuario,
        c.nombre || ' ' || c.apellidopaterno as nombre_cliente
      FROM historialreserva h
      INNER JOIN reserva r ON h.idreserva = r.idreserva
      LEFT JOIN usuario u ON h.idusuario = u.idusuario
      LEFT JOIN cliente cli ON r.idcliente = cli.idcliente
      LEFT JOIN usuario c ON cli.idcliente = c.idcliente
      WHERE 
        h.descripcion ILIKE $1 OR
        r.codigoreserva ILIKE $1 OR
        u.nombre ILIKE $1 OR
        c.nombre ILIKE $1
      ORDER BY h.fechacambio DESC
      LIMIT $2
    `;

    const result = await db.query(query, [`%${termino}%`, limit]);
    
    const historialProcesado = result.rows.map(row => ({
      ...row,
      detalles_json: row.detalles_json ? (typeof row.detalles_json === 'string' ? JSON.parse(row.detalles_json) : row.detalles_json) : null
    }));

    console.log(`✅ Búsqueda completada: ${historialProcesado.length} resultados para "${termino}"`);
    res.json(historialProcesado);
  } catch (error) {
    console.error('Error al buscar en historial:', error);
    res.status(500).json({ error: 'Error al buscar en historial', detalle: error.message });
  }
});

module.exports = router;