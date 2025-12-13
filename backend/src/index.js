const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();

const PORT = process.env.PORT || 8080; 

app.use(cors({
  origin: ['http://localhost:3000', 'http://localhost:3001'], 
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  exposedHeaders: ['Content-Length', 'X-JSON'],
  maxAge: 86400 // 24 horas de cache para preflight
}));

// Middlewares de parsing
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Log de requests (útil para debugging)
app.use((req, res, next) => {
  console.log(`${req.method} ${req.path}`);
  next();
});

// ============= RUTAS =============
app.use('/api/auth', require('./routes/auth'));  
app.use('/api/clientes', require('./routes/clientes'));
app.use('/api/empleados', require('./routes/empleados'));
app.use('/api/paquetes', require('./routes/paquetes'));
app.use('/api/reservas', require('./routes/reservas'));
app.use('/api/amenidades', require('./routes/amenidades'));
app.use('/api/roles', require('./routes/roles'));
app.use('/api/pagos', require('./routes/pagos'));
app.use('/api/proveedores', require('./routes/proveedores'));
app.use('/api/historial', require('./routes/historial'));

// ============= RUTAS DE PRUEBA =============
app.get('/', (req, res) => {
  res.json({ 
    mensaje: '✅ API de PasconTravel funcionando',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK',
    timestamp: new Date().toISOString(),
    service: 'PasconTravel API',
    port: PORT
  });
});

// ============= MANEJO DE ERRORES =============
// Ruta no encontrada
app.use((req, res, next) => {
  res.status(404).json({ 
    error: 'Ruta no encontrada',
    path: req.originalUrl,
    method: req.method
  });
});

// Error global
app.use((err, req, res, next) => {
  console.error('❌ Error del servidor:', err.stack);
  res.status(err.status || 500).json({ 
    error: 'Error interno del servidor',
    mensaje: err.message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

app.listen(PORT, () => {
  console.log('═══════════════════════════════════════════════');
  console.log(`🚀 Servidor PasconTravel corriendo`);
  console.log(`📍 URL: http://localhost:${PORT}`);
  console.log(`🌐 Entorno: ${process.env.NODE_ENV || 'development'}`);
  console.log(`📊 Base de datos: ${process.env.DB_NAME}`);
  console.log('📋 Rutas HISTORIAL disponibles:');
  console.log('   GET    /api/historial');
  console.log('   GET    /api/historial/estadisticas');
  console.log('   GET    /api/historial/reserva/:id');
  console.log('   GET    /api/historial/cliente/:id');
  console.log('   POST   /api/historial');
  console.log('   GET    /api/historial/exportar');
  console.log('   GET    /api/historial/buscar');
  console.log('═══════════════════════════════════════════════');
});

module.exports = app;