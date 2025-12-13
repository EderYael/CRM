const express = require('express');
const router = express.Router();
const db = require('../config/database');

// GET - Obtener todos los pagos
router.get('/', async (req, res) => {
  try {
    const result = await db.query(`
      SELECT 
        p.*,
        r.codigoreserva,
        c.nombre as clientenombre
      FROM pago p
      JOIN reserva r ON p.idreserva = r.idreserva
      JOIN usuario c ON r.idcliente = c.idusuario
      ORDER BY p.fechapago DESC
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error al obtener pagos:', error);
    res.status(500).json({ error: 'Error al obtener pagos' });
  }
});

// GET - Obtener pagos de una reserva
router.get('/reserva/:idReserva', async (req, res) => {
  try {
    const { idReserva } = req.params;
    
    const result = await db.query(`
      SELECT p.* 
      FROM pago p
      WHERE p.idreserva = $1
      ORDER BY p.fechapago DESC
    `, [idReserva]);
    
    res.json(result.rows);
  } catch (error) {
    console.error('Error al obtener pagos de la reserva:', error);
    res.status(500).json({ error: 'Error al obtener pagos de la reserva' });
  }
});

// GET - Obtener pago por ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.query(`
      SELECT 
        p.*,
        r.codigoreserva,
        c.nombre as clientenombre,
        c.correo as clientecorreo
      FROM pago p
      JOIN reserva r ON p.idreserva = r.idreserva
      JOIN usuario c ON r.idcliente = c.idusuario
      WHERE p.idpago = $1
    `, [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Pago no encontrado' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error al obtener pago:', error);
    res.status(500).json({ error: 'Error al obtener pago' });
  }
});

// POST - Registrar pago
router.post('/', async (req, res) => {
  try {
    const {
      idreserva,
      monto,
      metodopago,
      comprobante,
      transaccionid,
      notas
    } = req.body;

    const result = await db.query(
      `INSERT INTO pago 
       (idreserva, monto, metodopago, comprobante, transaccionid, notas) 
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING idpago`,
      [idreserva, monto, metodopago, comprobante, transaccionid, notas]
    );

    res.status(201).json({
      mensaje: 'Pago registrado exitosamente',
      idPago: result.rows[0].idpago
    });
  } catch (error) {
    console.error('Error al registrar pago:', error);
    res.status(500).json({ error: 'Error al registrar pago' });
  }
});

// PUT - Actualizar estado de pago
// PUT - Actualizar estado de pago
router.put('/:id/estado', async (req, res) => {
  try {
    const { id } = req.params;
    const { estado, fechaprocesamiento, notas } = req.body;
    
    // Si no se proporciona fecha, usar la actual
    const fecha = fechaprocesamiento || new Date().toISOString();
    
    const result = await db.query(
      `UPDATE pago SET 
       estado = $1, 
       fechaprocesamiento = $2, 
       notas = COALESCE($3, notas)
       WHERE idpago = $4
       RETURNING *`,
      [estado, fecha, notas, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Pago no encontrado' });
    }

    res.json({ 
      mensaje: 'Estado de pago actualizado exitosamente',
      pago: result.rows[0]
    });
  } catch (error) {
    console.error('Error al actualizar estado de pago:', error);
    res.status(500).json({ error: 'Error al actualizar estado de pago' });
  }
});
module.exports = router;