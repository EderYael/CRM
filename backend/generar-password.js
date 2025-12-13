const bcrypt = require('bcrypt');

const password = 'passwor'; // Tu contraseña actual

bcrypt.hash(password, 10, (err, hash) => {
  if (err) {
    console.error('Error:', err);
  } else {
    console.log('\n📝 Contraseña:', password);
    console.log('🔐 Hash generado:', hash);
    console.log('\n✅ Copia y ejecuta este SQL en PostgreSQL:');
    console.log('-------------------------------------------');
    console.log(`UPDATE Usuario SET contrasena = '${hash}' WHERE correo = 'mendozaederyael@gmail.com';`);
    console.log('-------------------------------------------\n');
  }
});