const express = require('express');
const router = express.Router();
const db = require('../config/database');

// GET - Obtener todas las amenidades
router.get('/', async (req, res) => {
  try {
    const result = await db.query('SELECT * FROM amenidad ORDER BY nombre');
    res.json(result.rows);
  } catch (error) {
    console.error('Error al obtener amenidades:', error);
    res.status(500).json({ error: 'Error al obtener amenidades' });
  }
});

// GET - Obtener amenidad por ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.query(
      'SELECT * FROM amenidad WHERE idamenidad = $1',
      [id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Amenidad no encontrada' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error al obtener amenidad:', error);
    res.status(500).json({ error: 'Error al obtener amenidad' });
  }
});

// POST - Crear amenidad
router.post('/', async (req, res) => {
  try {
    const {
      nombre,
      descripcion,
      icono,
      categoria,
      costoadicional,
      esopcional
    } = req.body;

    const result = await db.query(
      `INSERT INTO amenidad 
       (nombre, descripcion, icono, categoria, costoadicional, esopcional) 
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING idamenidad`,
      [nombre, descripcion, icono, categoria, costoadicional, esopcional]
    );

    res.status(201).json({
      mensaje: 'Amenidad creada exitosamente',
      idAmenidad: result.rows[0].idamenidad
    });
  } catch (error) {
    console.error('Error al crear amenidad:', error);
    res.status(500).json({ error: 'Error al crear amenidad' });
  }
});

// PUT - Actualizar amenidad
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      nombre,
      descripcion,
      icono,
      categoria,
      costoadicional,
      esopcional,
      estado
    } = req.body;

    await db.query(
      `UPDATE amenidad SET 
       nombre = $1, descripcion = $2, icono = $3, categoria = $4, 
       costoadicional = $5, esopcional = $6, estado = $7
       WHERE idamenidad = $8`,
      [nombre, descripcion, icono, categoria, costoadicional, esopcional, estado, id]
    );

    res.json({ mensaje: 'Amenidad actualizada exitosamente' });
  } catch (error) {
    console.error('Error al actualizar amenidad:', error);
    res.status(500).json({ error: 'Error al actualizar amenidad' });
  }
});

// DELETE - Eliminar amenidad
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    await db.query('DELETE FROM amenidad WHERE idamenidad = $1', [id]);

    res.json({ mensaje: 'Amenidad eliminada exitosamente' });
  } catch (error) {
    console.error('Error al eliminar amenidad:', error);
    res.status(500).json({ error: 'Error al eliminar amenidad' });
  }
});

module.exports = router;