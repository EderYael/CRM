const express = require('express');
const router = express.Router();
const pool = require('../config/database');

// GET - Obtener todas las reservas
router.get('/', async (req, res) => {
  try {
    const { estado } = req.query;
    
    let query = `
      SELECT 
        r.*,
        c.nombre as clientenombre,
        c.correo as clientecorreo,
        p.nombrepaquete,
        p.destino,
        e.nombre as empleadoasignado
      FROM reserva r
      JOIN usuario c ON r.idcliente = c.idusuario
      JOIN paqueteturistico p ON r.idpaquete = p.idpaquete
      LEFT JOIN usuario e ON r.idempleadoasignado = e.idusuario
    `;
    
    if (estado) {
      query += ' WHERE r.estado = $1';
    }
    
    query += ' ORDER BY r.fechareserva DESC';
    
    const result = await pool.query(query, estado ? [estado] : []);
    res.json(result.rows);
  } catch (error) {
    console.error('Error al obtener reservas:', error);
    res.status(500).json({ error: 'Error al obtener reservas' });
  }
});

// GET - Obtener reserva por ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(`
      SELECT 
        r.*,
        c.nombre as clientenombre,
        c.correo as clientecorreo,
        p.nombrepaquete,
        p.destino,
        p.duraciondias,
        e.nombre as empleadoasignado
      FROM reserva r
      JOIN usuario c ON r.idcliente = c.idusuario
      JOIN paqueteturistico p ON r.idpaquete = p.idpaquete
      LEFT JOIN usuario e ON r.idempleadoasignado = e.idusuario
      WHERE r.idreserva = $1
    `, [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Reserva no encontrada' });
    }
    
    // Obtener amenidades de la reserva
    const amenidadesResult = await pool.query(`
      SELECT a.*, ra.cantidad, ra.precio, ra.incluidoenpaquete
      FROM reserva_amenidad ra
      JOIN amenidad a ON ra.idamenidad = a.idamenidad
      WHERE ra.idreserva = $1
    `, [id]);
    
    // Obtener historial de la reserva
    const historialResult = await pool.query(`
      SELECT h.*, u.nombre as usuarionombre
      FROM historialreserva h
      JOIN usuario u ON h.idusuario = u.idusuario
      WHERE h.idreserva = $1
      ORDER BY h.fechacambio DESC
    `, [id]);
    
    const reserva = {
      ...result.rows[0],
      amenidades: amenidadesResult.rows,
      historial: historialResult.rows
    };
    
    res.json(reserva);
  } catch (error) {
    console.error('Error al obtener reserva:', error);
    res.status(500).json({ error: 'Error al obtener reserva' });
  }
});

// POST - Crear nueva reserva
router.post('/', async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    console.log('📥 === DATOS RECIBIDOS EN BACKEND ===');
    console.log('Body completo:', JSON.stringify(req.body, null, 2));
    
    // Extraer datos (probar ambos formatos: camelCase y lowercase)
    const idcliente = req.body.idcliente || req.body.idCliente;
    const idpaquete = req.body.idpaquete || req.body.idPaquete;
    const fechainicioviaje = req.body.fechainicioviaje || req.body.fechaInicioViaje;
    const fechafinviaje = req.body.fechafinviaje || req.body.fechaFinViaje;
    const cantidadadultos = req.body.cantidadadultos || req.body.cantidadAdultos;
    const cantidadninos = req.body.cantidadninos || req.body.cantidadNinos || 0;
    const preciototal = req.body.preciototal || req.body.precioTotal;
    const descuentoaplicado = req.body.descuentoaplicado || req.body.descuentoAplicado || 0;
    const lugarorigen = req.body.lugarorigen || req.body.lugarOrigen || null;
    const requisitosespeciales = req.body.requisitosespeciales || req.body.requisitosEspeciales || null;
    const metodopagopreferido = req.body.metodopagopreferido || req.body.metodoPagoPreferido || 'Efectivo';

    console.log('🔍 === VALORES EXTRAÍDOS ===');
    console.log('idcliente:', idcliente, 'tipo:', typeof idcliente);
    console.log('idpaquete:', idpaquete, 'tipo:', typeof idpaquete);
    console.log('preciototal:', preciototal, 'tipo:', typeof preciototal);

    // Validaciones
    if (!idcliente || idcliente === 'null' || idcliente === '') {
      return res.status(400).json({ 
        error: 'idCliente es requerido',
        recibido: idcliente,
        bodyCompleto: req.body
      });
    }

    if (!idpaquete || idpaquete === 'null' || idpaquete === '') {
      return res.status(400).json({ 
        error: 'idPaquete es requerido',
        recibido: idpaquete,
        bodyCompleto: req.body
      });
    }

    if (!fechainicioviaje || !fechafinviaje) {
      return res.status(400).json({ 
        error: 'Fechas son requeridas',
        fechainicioviaje,
        fechafinviaje
      });
    }

    // Convertir a números
    const idClienteNum = parseInt(idcliente);
    const idPaqueteNum = parseInt(idpaquete);
    const cantAdultos = parseInt(cantidadadultos) || 1;
    const cantNinos = parseInt(cantidadninos) || 0;
    const precioTotal = parseFloat(preciototal) || 0;
    const descuento = parseFloat(descuentoaplicado) || 0;

    console.log('🔢 === VALORES CONVERTIDOS ===');
    console.log('idClienteNum:', idClienteNum, 'válido?', !isNaN(idClienteNum));
    console.log('idPaqueteNum:', idPaqueteNum, 'válido?', !isNaN(idPaqueteNum));
    console.log('precioTotal:', precioTotal, 'válido?', !isNaN(precioTotal));

    // Validar conversiones
    if (isNaN(idClienteNum) || idClienteNum <= 0) {
      return res.status(400).json({ 
        error: 'idCliente debe ser un número válido mayor a 0',
        recibido: idcliente,
        convertido: idClienteNum
      });
    }

    if (isNaN(idPaqueteNum) || idPaqueteNum <= 0) {
      return res.status(400).json({ 
        error: 'idPaquete debe ser un número válido mayor a 0',
        recibido: idpaquete,
        convertido: idPaqueteNum
      });
    }

    if (isNaN(precioTotal)) {
      return res.status(400).json({ 
        error: 'precioTotal debe ser un número válido',
        recibido: preciototal,
        convertido: precioTotal
      });
    }

    // Generar código único de reserva
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 7).toUpperCase();
    const codigoReserva = `RES-${timestamp}-${random}`;
    
    const precioFinal = precioTotal - descuento;

    console.log('💾 === INSERTANDO EN BD ===');
    console.log('Código:', codigoReserva);
    console.log('Cliente:', idClienteNum);
    console.log('Paquete:', idPaqueteNum);
    console.log('Precio:', precioTotal, 'Final:', precioFinal);

    const queryReserva = `
      INSERT INTO reserva 
      (codigoreserva, idcliente, idpaquete, fechainicioviaje, fechafinviaje, 
       cantidadadultos, cantidadninos, preciototal, descuentoaplicado, preciofinal,
       lugarorigen, requisitosespeciales, metodopagopreferido, estado)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'Pendiente')
      RETURNING idreserva, codigoreserva, idcliente, idpaquete
    `;

    const values = [
      codigoReserva,
      idClienteNum,
      idPaqueteNum,
      fechainicioviaje,
      fechafinviaje,
      cantAdultos,
      cantNinos,
      precioTotal,
      descuento,
      precioFinal,
      lugarorigen,
      requisitosespeciales,
      metodopagopreferido
    ];

    console.log('📋 Valores a insertar:', values);

    const result = await client.query(queryReserva, values);
    
    await client.query('COMMIT');
    
    console.log('✅ === RESERVA CREADA ===');
    console.log('Resultado:', result.rows[0]);

    res.status(201).json({
      mensaje: 'Reserva creada exitosamente',
      reserva: result.rows[0]
    });
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ === ERROR AL CREAR RESERVA ===');
    console.error('Mensaje:', error.message);
    console.error('Stack:', error.stack);
    console.error('Detail:', error.detail);
    
    res.status(500).json({ 
      error: 'Error al crear reserva',
      mensaje: error.message,
      detalles: error.detail,
      body: req.body
    });
  } finally {
    client.release();
  }
});

// PUT - Actualizar estado de reserva
router.put('/:id/estado', async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { id } = req.params;
    const { estado, idusuario, motivo } = req.body;

    // Obtener estado anterior
    const result = await client.query(
      'SELECT estado FROM reserva WHERE idreserva = $1',
      [id]
    );
    
    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Reserva no encontrada' });
    }

    const estadoAnterior = result.rows[0].estado;

    // Actualizar estado
    let updateQuery = 'UPDATE reserva SET estado = $1';
    const queryParams = [estado];
    let paramCount = 1;

    if (estado === 'Confirmada') {
      updateQuery += `, fechaconfirmacion = CURRENT_TIMESTAMP`;
    } else if (estado === 'Cancelada') {
      paramCount++;
      updateQuery += `, fechacancelacion = CURRENT_TIMESTAMP, motivocancelacion = $${paramCount}`;
      queryParams.push(motivo);
    }

    paramCount++;
    updateQuery += ` WHERE idreserva = $${paramCount}`;
    queryParams.push(id);

    await client.query(updateQuery, queryParams);

    // Registrar en historial
    await client.query(
      `INSERT INTO historialreserva (idreserva, idusuario, accion, descripcion, datosanteriores) 
       VALUES ($1, $2, 'Cambio de Estado', $3, $4)`,
      [id, idusuario, `Estado cambiado de ${estadoAnterior} a ${estado}`, JSON.stringify({ estado_anterior: estadoAnterior, motivo: motivo })]
    );

    await client.query('COMMIT');

    res.json({ 
      mensaje: 'Estado de reserva actualizado exitosamente',
      estadoAnterior: estadoAnterior,
      estadoNuevo: estado
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error al actualizar estado de reserva:', error);
    res.status(500).json({ error: 'Error al actualizar estado de reserva' });
  } finally {
    client.release();
  }
});

// PUT - Asignar empleado a reserva
router.put('/:id/asignar', async (req, res) => {
  try {
    const { id } = req.params;
    const { idempleado } = req.body;
    
    await pool.query(
      'UPDATE reserva SET idempleadoasignado = $1 WHERE idreserva = $2',
      [idempleado, id]
    );

    res.json({ mensaje: 'Empleado asignado a la reserva exitosamente' });
  } catch (error) {
    console.error('Error al asignar empleado:', error);
    res.status(500).json({ error: 'Error al asignar empleado a la reserva' });
  }
});

// POST - Crear reserva desde cliente
router.post('/cliente', async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    console.log('📥 === DATOS RECIBIDOS DE CLIENTE ===');
    console.log('Body:', JSON.stringify(req.body, null, 2));
    
    // Extraer datos en formato camelCase
    const {
      idCliente,
      idPaquete,
      fechaInicioViaje,
      fechaFinViaje,
      cantidadAdultos,
      cantidadNinos = 0,
      precioTotal,
      descuentoAplicado = 0,
      lugarOrigen = null,
      requisitosEspeciales = null,
      metodoPagoPreferido = 'Efectivo'
    } = req.body;

    console.log('🔍 === VALORES EXTRAÍDOS ===');
    console.log('idCliente:', idCliente);
    console.log('idPaquete:', idPaquete);
    console.log('precioTotal:', precioTotal);

    // Validaciones
    if (!idCliente) {
      return res.status(400).json({ 
        error: 'ID de cliente es requerido',
        recibido: req.body
      });
    }

    if (!idPaquete) {
      return res.status(400).json({ 
        error: 'ID de paquete es requerido',
        recibido: req.body
      });
    }

    // Convertir a números
    const idClienteNum = parseInt(idCliente);
    const idPaqueteNum = parseInt(idPaquete);
    const cantAdultos = parseInt(cantidadAdultos) || 1;
    const cantNinos = parseInt(cantidadNinos) || 0;
    const precioTotalNum = parseFloat(precioTotal) || 0;
    const descuento = parseFloat(descuentoAplicado) || 0;

    // Validar conversiones
    if (isNaN(idClienteNum) || idClienteNum <= 0) {
      return res.status(400).json({ 
        error: 'ID de cliente debe ser un número válido',
        recibido: idCliente,
        convertido: idClienteNum
      });
    }

    // Generar código único
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 7).toUpperCase();
    const codigoReserva = `CLI-${timestamp}-${random}`;
    
    const precioFinal = precioTotalNum - descuento;

    console.log('💾 === INSERTANDO RESERVA CLIENTE ===');
    console.log('Código:', codigoReserva);

    const queryReserva = `
      INSERT INTO reserva 
      (codigoreserva, idcliente, idpaquete, fechainicioviaje, fechafinviaje, 
       cantidadadultos, cantidadninos, preciototal, descuentoaplicado, preciofinal,
       lugarorigen, requisitosespeciales, metodopagopreferido, estado)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'Pendiente')
      RETURNING idreserva, codigoreserva, idcliente, idpaquete, estado, preciofinal
    `;

    const values = [
      codigoReserva,
      idClienteNum,
      idPaqueteNum,
      fechaInicioViaje,
      fechaFinViaje,
      cantAdultos,
      cantNinos,
      precioTotalNum,
      descuento,
      precioFinal,
      lugarOrigen,
      requisitosEspeciales,
      metodoPagoPreferido
    ];

    const result = await client.query(queryReserva, values);
    
    await client.query('COMMIT');
    
    console.log('✅ === RESERVA CLIENTE CREADA ===');

    res.status(201).json({
      mensaje: 'Reserva creada exitosamente',
      reserva: result.rows[0]
    });
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ Error al crear reserva cliente:', error);
    
    res.status(500).json({ 
      error: 'Error al crear reserva',
      mensaje: error.message,
      detalles: error.detail
    });
  } finally {
    client.release();
  }
});

// GET - Obtener reservas por cliente ID
router.get('/cliente/:idCliente', async (req, res) => {
  try {
    const { idCliente } = req.params;
    
    console.log('🔍 Buscando reservas para cliente:', idCliente);
    
    const query = `
      SELECT 
        r.*,
        p.nombrepaquete,
        p.destino,
        p.duraciondias,
        c.nombre as nombrecliente,
        c.correo as correocliente
      FROM reserva r
      JOIN paqueteturistico p ON r.idpaquete = p.idpaquete
      JOIN usuario c ON r.idcliente = c.idusuario
      WHERE r.idcliente = $1
      ORDER BY r.fechareserva DESC
    `;

    const result = await pool.query(query, [parseInt(idCliente)]);
    
    console.log(`📊 Encontradas ${result.rows.length} reservas`);
    
    res.json(result.rows);
  } catch (error) {
    console.error('Error al obtener reservas del cliente:', error);
    res.status(500).json({ 
      error: 'Error al obtener reservas del cliente',
      detalle: error.message 
    });
  }
});

module.exports = router;