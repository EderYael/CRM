const express = require('express');
const router = express.Router();
const db = require('../config/database');

// GET - Obtener todos los paquetes
router.get('/', async (req, res) => {
  try {
    const { soloActivos } = req.query;
    
    let query = `
      SELECT * FROM paqueteturistico 
    `;
    
    if (soloActivos === 'true') {
      query += ` WHERE estado = 'Activo' AND visibleclientes = true`;
    }
    
    query += ' ORDER BY fechacreacion DESC';
    
    const result = await db.query(query);
    res.json(result.rows);
  } catch (error) {
    console.error('Error al obtener paquetes:', error);
    res.status(500).json({ error: 'Error al obtener paquetes' });
  }
});

// GET - Obtener paquete por ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.query(
      'SELECT * FROM paqueteturistico WHERE idpaquete = $1',
      [id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Paquete no encontrado' });
    }
    
    // Obtener amenidades del paquete
    const amenidadesResult = await db.query(`
      SELECT a.*, pa.incluido, pa.costoextra, pa.notas
      FROM paquete_amenidad pa
      JOIN amenidad a ON pa.idamenidad = a.idamenidad
      WHERE pa.idpaquete = $1
    `, [id]);
    
    const paquete = {
      ...result.rows[0],
      amenidades: amenidadesResult.rows
    };
    
    res.json(paquete);
  } catch (error) {
    console.error('Error al obtener paquete:', error);
    res.status(500).json({ error: 'Error al obtener paquete' });
  }
});

// POST - Crear paquete
router.post('/', async (req, res) => {
  try {
    const {
      nombrepaquete,
      descripcion,
      destino,
      duraciondias,
      precioadulto,
      precionino,
      incluye,
      noincluye,
      requisitos,
      condicionescancelacion,
      imagenes,
      estado,
      visibleclientes,
      destacado,
      capacidadmaxima,
      fechainiciovalidez,
      fechafinvalidez
    } = req.body;

    const result = await db.query(
      `INSERT INTO paqueteturistico 
       (nombrepaquete, descripcion, destino, duraciondias, precioadulto, precionino,
        incluye, noincluye, requisitos, condicionescancelacion, imagenes, estado,
        visibleclientes, destacado, capacidadmaxima, fechainiciovalidez, fechafinvalidez) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
       RETURNING idpaquete`,
      [
        nombrepaquete, descripcion, destino, duraciondias, precioadulto, precionino,
        JSON.stringify(incluye || []), JSON.stringify(noincluye || []), requisitos, 
        condicionescancelacion, JSON.stringify(imagenes || []), estado,
        visibleclientes, destacado, capacidadmaxima, fechainiciovalidez, fechafinvalidez
      ]
    );

    res.status(201).json({
      mensaje: 'Paquete creado exitosamente',
      idPaquete: result.rows[0].idpaquete
    });
  } catch (error) {
    console.error('Error al crear paquete:', error);
    res.status(500).json({ error: 'Error al crear paquete' });
  }
});

// PUT - Actualizar paquete
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      nombrepaquete,
      descripcion,
      destino,
      duraciondias,
      precioadulto,
      precionino,
      incluye,
      noincluye,
      requisitos,
      condicionescancelacion,
      imagenes,
      estado,
      visibleclientes,
      destacado,
      capacidadmaxima,
      fechainiciovalidez,
      fechafinvalidez
    } = req.body;

    await db.query(
      `UPDATE paqueteturistico SET 
       nombrepaquete = $1, descripcion = $2, destino = $3, duraciondias = $4, 
       precioadulto = $5, precionino = $6, incluye = $7, noincluye = $8, 
       requisitos = $9, condicionescancelacion = $10, imagenes = $11, estado = $12,
       visibleclientes = $13, destacado = $14, capacidadmaxima = $15, 
       fechainiciovalidez = $16, fechafinvalidez = $17
       WHERE idpaquete = $18`,
      [
        nombrepaquete, descripcion, destino, duraciondias, precioadulto, precionino,
        JSON.stringify(incluye || []), JSON.stringify(noincluye || []), requisitos, 
        condicionescancelacion, JSON.stringify(imagenes || []), estado,
        visibleclientes, destacado, capacidadmaxima, fechainiciovalidez, fechafinvalidez, id
      ]
    );

    res.json({ mensaje: 'Paquete actualizado exitosamente' });
  } catch (error) {
    console.error('Error al actualizar paquete:', error);
    res.status(500).json({ error: 'Error al actualizar paquete' });
  }
});

// POST - Agregar amenidad a paquete
router.post('/:id/amenidades', async (req, res) => {
  try {
    const { id } = req.params;
    const { idamenidad, incluido, costoextra, notas } = req.body;
    
    await db.query(
      `INSERT INTO paquete_amenidad (idpaquete, idamenidad, incluido, costoextra, notas) 
       VALUES ($1, $2, $3, $4, $5) 
       ON CONFLICT (idpaquete, idamenidad) 
       DO UPDATE SET incluido = $6, costoextra = $7, notas = $8`,
      [id, idamenidad, incluido, costoextra, notas, incluido, costoextra, notas]
    );

    res.json({ mensaje: 'Amenidad agregada al paquete exitosamente' });
  } catch (error) {
    console.error('Error al agregar amenidad:', error);
    res.status(500).json({ error: 'Error al agregar amenidad al paquete' });
  }
});

// DELETE - Remover amenidad de paquete
router.delete('/:id/amenidades/:idAmenidad', async (req, res) => {
  try {
    const { id, idAmenidad } = req.params;
    
    await db.query(
      'DELETE FROM paquete_amenidad WHERE idpaquete = $1 AND idamenidad = $2',
      [id, idAmenidad]
    );

    res.json({ mensaje: 'Amenidad removida del paquete exitosamente' });
  } catch (error) {
    console.error('Error al remover amenidad:', error);
    res.status(500).json({ error: 'Error al remover amenidad del paquete' });
  }
});

module.exports = router;