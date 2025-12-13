// routes/roles.js
const express = require('express');
const router = express.Router();
const db = require('../config/database');

// GET - Obtener todos los roles
router.get('/', async (req, res) => {
  try {
    const result = await db.query('SELECT * FROM rol ORDER BY nombrerol');
    res.json(result.rows);
  } catch (error) {
    console.error('Error al obtener roles:', error);
    res.status(500).json({ error: 'Error al obtener roles' });
  }
});

// GET - Obtener rol por ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.query(
      'SELECT * FROM rol WHERE idrol = $1',
      [id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Rol no encontrado' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error al obtener rol:', error);
    res.status(500).json({ error: 'Error al obtener rol' });
  }
});

// POST - Crear rol
router.post('/', async (req, res) => {
  try {
    const {
      nombrerol,
      descripcion,
      permisos
    } = req.body;

    const result = await db.query(
      `INSERT INTO rol (nombrerol, descripcion, permisos) 
       VALUES ($1, $2, $3)
       RETURNING idrol`,
      [nombrerol, descripcion, JSON.stringify(permisos)]
    );

    res.status(201).json({
      mensaje: 'Rol creado exitosamente',
      idRol: result.rows[0].idrol
    });
  } catch (error) {
    console.error('Error al crear rol:', error);
    
    if (error.code === '23505') {
      return res.status(400).json({ error: 'El nombre del rol ya existe' });
    }
    
    res.status(500).json({ error: 'Error al crear rol' });
  }
});

// PUT - Actualizar rol
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      nombrerol,
      descripcion,
      permisos,
      estado
    } = req.body;

    await db.query(
      `UPDATE rol SET 
       nombrerol = $1, descripcion = $2, permisos = $3, estado = $4
       WHERE idrol = $5`,
      [nombrerol, descripcion, JSON.stringify(permisos), estado, id]
    );

    res.json({ mensaje: 'Rol actualizado exitosamente' });
  } catch (error) {
    console.error('Error al actualizar rol:', error);
    res.status(500).json({ error: 'Error al actualizar rol' });
  }
});

// DELETE - Eliminar rol
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const usoResult = await db.query(
      'SELECT COUNT(*) as count FROM empleado_rol WHERE idrol = $1 AND activo = true',
      [id]
    );
    
    if (parseInt(usoResult.rows[0].count) > 0) {
      return res.status(400).json({ 
        error: 'No se puede eliminar el rol porque está asignado a empleados activos' 
      });
    }
    
    await db.query('DELETE FROM rol WHERE idrol = $1', [id]);

    res.json({ mensaje: 'Rol eliminado exitosamente' });
  } catch (error) {
    console.error('Error al eliminar rol:', error);
    res.status(500).json({ error: 'Error al eliminar rol' });
  }
});

module.exports = router;