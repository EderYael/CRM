const express = require('express');
const router = express.Router();
const db = require('../config/database');

// GET - Obtener todos los proveedores
router.get('/', async (req, res) => {
  try {
    const result = await db.query('SELECT * FROM proveedor ORDER BY nombreempresa');
    res.json(result.rows);
  } catch (error) {
    console.error('Error al obtener proveedores:', error);
    res.status(500).json({ error: 'Error al obtener proveedores' });
  }
});

// GET - Obtener proveedor por ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.query(
      'SELECT * FROM proveedor WHERE idproveedor = $1',
      [id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Proveedor no encontrado' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error al obtener proveedor:', error);
    res.status(500).json({ error: 'Error al obtener proveedor' });
  }
});

// POST - Crear proveedor
router.post('/', async (req, res) => {
  try {
    const {
      nombreempresa,
      contacto,
      telefono,
      correo,
      direccion,
      tiposervicio
    } = req.body;

    const result = await db.query(
      `INSERT INTO proveedor 
       (nombreempresa, contacto, telefono, correo, direccion, tiposervicio) 
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING idproveedor`,
      [nombreempresa, contacto, telefono, correo, direccion, tiposervicio]
    );

    res.status(201).json({
      mensaje: 'Proveedor creado exitosamente',
      idProveedor: result.rows[0].idproveedor
    });
  } catch (error) {
    console.error('Error al crear proveedor:', error);
    res.status(500).json({ error: 'Error al crear proveedor' });
  }
});

// PUT - Actualizar proveedor
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      nombreempresa,
      contacto,
      telefono,
      correo,
      direccion,
      tiposervicio,
      estado
    } = req.body;

    await db.query(
      `UPDATE proveedor SET 
       nombreempresa = $1, contacto = $2, telefono = $3, correo = $4, 
       direccion = $5, tiposervicio = $6, estado = $7
       WHERE idproveedor = $8`,
      [nombreempresa, contacto, telefono, correo, direccion, tiposervicio, estado, id]
    );

    res.json({ mensaje: 'Proveedor actualizado exitosamente' });
  } catch (error) {
    console.error('Error al actualizar proveedor:', error);
    res.status(500).json({ error: 'Error al actualizar proveedor' });
  }
});

// DELETE - Eliminar proveedor
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    await db.query('DELETE FROM proveedor WHERE idproveedor = $1', [id]);

    res.json({ mensaje: 'Proveedor eliminado exitosamente' });
  } catch (error) {
    console.error('Error al eliminar proveedor:', error);
    res.status(500).json({ error: 'Error al eliminar proveedor' });
  }
});

module.exports = router;