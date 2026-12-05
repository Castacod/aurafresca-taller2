process.env.DB_DRIVER = 'local';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const dbConnection = require('../src/config/database');
const { seedInitialData } = require('../src/utils/seedData');
const createApp = require('../src/app');

let server;
let baseUrl;
let tempDbFile;
let adminToken;
let clientToken;

async function jsonFetch(endpoint, options = {}) {
  const { method = 'GET', token = null, body = undefined } = options;
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${endpoint}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  const data = await res.json();
  return { status: res.status, data };
}

test.before(async () => {
  process.env.DB_DRIVER = 'local';
  tempDbFile = path.join(os.tmpdir(), `aurafresca-test-${Date.now()}.json`);
  await dbConnection.connect(tempDbFile);
  await seedInitialData();

  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await dbConnection.close();
  if (tempDbFile && fs.existsSync(tempDbFile)) {
    fs.unlinkSync(tempDbFile);
  }
});

test('1. Health endpoint responde JSON con estado del DAO', async () => {
  const { status, data } = await jsonFetch('/api/health');
  assert.equal(status, 200);
  assert.equal(data.ok, true);
  assert.equal(data.data.estado, 'operativo');
});

test('2. Catálogo dinámico y filtros avanzados funcionan sobre datos semilla', async () => {
  const all = await jsonFetch('/api/productos');
  assert.equal(all.status, 200);
  assert.equal(all.data.data.length, 12);
  assert.ok(all.data.data[0].semiotica.caducidad);
  assert.ok(all.data.data[0].semiotica.inventario);

  const filtered = await jsonFetch('/api/productos?categoria=L%C3%A1cteos%20y%20Huevos&soloDisponibles=true');
  assert.equal(filtered.status, 200);
  assert.ok(filtered.data.data.length >= 2);
  assert.ok(filtered.data.data.every((p) => p.categoria === 'Lácteos y Huevos' && p.stock > 0));
});

test('3. Autenticación JWT de Admin, Cliente y control de acceso por rol', async () => {
  const adminLogin = await jsonFetch('/api/auth/login', {
    method: 'POST',
    body: { email: 'admin@aurafresca.co', password: 'Admin2026*' }
  });
  assert.equal(adminLogin.status, 200);
  assert.equal(adminLogin.data.data.usuario.rol, 'admin');
  adminToken = adminLogin.data.data.token;

  const clientLogin = await jsonFetch('/api/auth/login', {
    method: 'POST',
    body: { email: 'cliente@aurafresca.co', password: 'Cliente2026*' }
  });
  assert.equal(clientLogin.status, 200);
  assert.equal(clientLogin.data.data.usuario.rol, 'cliente');
  clientToken = clientLogin.data.data.token;

  // Un cliente no puede acceder al dashboard administrativo
  const forbidden = await jsonFetch('/api/dashboard/resumen', { token: clientToken });
  assert.equal(forbidden.status, 403);
});

test('4. Dashboard administrativo reporta KPIs y alertas automáticas de stock mínimo y caducidad', async () => {
  const res = await jsonFetch('/api/dashboard/resumen', { token: adminToken });
  assert.equal(res.status, 200);
  assert.ok(res.data.data.kpis.productosActivos >= 12);
  assert.ok(res.data.data.alertas.stock.length >= 3);
  assert.ok(res.data.data.alertas.caducidad.length >= 3);
});

test('5. CRUD completo de inventario y ajuste rápido de stock', async () => {
  const futureDate = new Date(Date.now() + 9 * 86400000).toISOString().slice(0, 10);

  const sampleBase64Jpg =
    'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==';

  const created = await jsonFetch('/api/productos', {
    method: 'POST',
    token: adminToken,
    body: {
      nombre: 'Fresas Orgánicas Test',
      sku: 'AF-TST-901',
      categoria: 'Frutas y Verduras',
      descripcion: 'Fresas frescas de prueba con trazabilidad completa en cadena de frío.',
      precio: 13500,
      stock: 15,
      stock_minimo: 5,
      fecha_caducidad: futureDate,
      imagen: sampleBase64Jpg
    }
  });
  assert.equal(created.status, 201);
  assert.equal(created.data.data.imagen, sampleBase64Jpg);
  const id = created.data.data.id;

  const updated = await jsonFetch(`/api/productos/${id}`, {
    method: 'PUT',
    token: adminToken,
    body: { precio: 14500 }
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.data.data.precio, 14500);

  const adjusted = await jsonFetch(`/api/inventario/${id}/stock`, {
    method: 'PATCH',
    token: adminToken,
    body: { delta: -12 }
  });
  assert.equal(adjusted.status, 200);
  assert.equal(adjusted.data.data.stock, 3);
  assert.equal(adjusted.data.data.semiotica.inventario.estado, 'bajo');

  const deleted = await jsonFetch(`/api/productos/${id}`, {
    method: 'DELETE',
    token: adminToken
  });
  assert.equal(deleted.status, 200);
  assert.equal(deleted.data.data.eliminado, true);
});

test('6. Carrito bloquea productos vencidos y checkout descuenta stock y permite cambio de estado', async () => {
  const list = await jsonFetch('/api/productos');
  const vencido = list.data.data.find((p) => p.semiotica.caducidad.estado === 'vencido');
  const fresco = list.data.data.find((p) => p.sku === 'AF-FRU-001');
  assert.ok(vencido, 'Debe existir un producto vencido en semilla para probar el bloqueo');
  assert.ok(fresco, 'Debe existir el Aguacate Hass en semilla');

  const blocked = await jsonFetch('/api/carrito', {
    method: 'POST',
    token: clientToken,
    body: { productoId: vencido.id, cantidad: 1 }
  });
  assert.equal(blocked.status, 400);
  assert.equal(blocked.data.error.code, 'EXPIRED_PRODUCT');

  const stockInicial = fresco.stock;
  const added = await jsonFetch('/api/carrito', {
    method: 'POST',
    token: clientToken,
    body: { productoId: fresco.id, cantidad: 2 }
  });
  assert.equal(added.status, 200);
  assert.equal(added.data.data.totalArticulos, 2);

  const order = await jsonFetch('/api/pedidos', {
    method: 'POST',
    token: clientToken,
    body: {
      direccion: 'Calle 85 #12-30 Apto 501',
      ciudad: 'Bogotá',
      telefono: '315 842 1920',
      metodoPago: 'tarjeta'
    }
  });
  assert.equal(order.status, 201);
  assert.equal(order.data.data.estado, 'pendiente');

  const afterProduct = await jsonFetch(`/api/productos/${fresco.id}`);
  assert.equal(afterProduct.data.data.stock, stockInicial - 2);

  const cartAfter = await jsonFetch('/api/carrito', { token: clientToken });
  assert.equal(cartAfter.data.data.totalArticulos, 0);

  const statusUpdate = await jsonFetch(`/api/pedidos/${order.data.data.id}/estado`, {
    method: 'PATCH',
    token: adminToken,
    body: { estado: 'enviado' }
  });
  assert.equal(statusUpdate.status, 200);
  assert.equal(statusUpdate.data.data.estado, 'enviado');
});

test('8. Autenticación con Google crea cuenta nueva verificada y vincula cuentas existentes', async () => {
  const authController = require('../src/controllers/authController');

  const cfg = await jsonFetch('/api/auth/config');
  assert.equal(cfg.status, 200);
  assert.equal(typeof cfg.data.data.googleEnabled, 'boolean');

  authController.setGoogleVerifier(async (token) => {
    if (token === 'google-new-user-token') {
      return {
        sub: 'google-sub-1001',
        email: 'nuevo.google@gmail.com',
        name: 'Sofía Google',
        picture: 'https://lh3.googleusercontent.com/a/default-user',
        email_verified: true
      };
    }
    if (token === 'google-existing-admin-token') {
      return {
        sub: 'google-sub-admin-99',
        email: 'admin@aurafresca.co',
        name: 'Laura Méndez (Admin)',
        picture: 'https://lh3.googleusercontent.com/a/admin-user',
        email_verified: true
      };
    }
    throw new Error('Token inválido');
  });

  try {
    // 1. Usuario nuevo creado automáticamente vía Google
    const created = await jsonFetch('/api/auth/google', {
      method: 'POST',
      body: { credential: 'google-new-user-token' }
    });
    assert.equal(created.status, 201);
    assert.equal(created.data.data.esNuevoUsuario, true);
    assert.equal(created.data.data.usuario.authProvider, 'google');
    assert.equal(created.data.data.usuario.emailVerified, true);
    assert.ok(created.data.data.token);

    // 2. Cuenta existente vinculada con Google preservando rol admin
    const linked = await jsonFetch('/api/auth/google', {
      method: 'POST',
      body: { credential: 'google-existing-admin-token' }
    });
    assert.equal(linked.status, 200);
    assert.equal(linked.data.data.esNuevoUsuario, false);
    assert.equal(linked.data.data.usuario.rol, 'admin');
    assert.equal(linked.data.data.usuario.authProvider, 'hybrid');
  } finally {
    authController.setGoogleVerifier(null);
  }
});

test('7. Auditoría de Rúbrica: HTML5 semántico estricto y cero CSS/JS embebido', () => {
  const htmlFiles = ['index.html', 'producto.html', 'admin.html', 'cuenta.html'];
  for (const file of htmlFiles) {
    const content = fs.readFileSync(path.resolve(process.cwd(), 'public', file), 'utf8');
    assert.ok(!/\sstyle\s*=/i.test(content), `${file} no debe tener atributos style inline`);
    assert.ok(!/<style[\s>]/i.test(content), `${file} no debe tener bloques <style>`);
    assert.ok(!/\son(click|change|submit|input|load)\s*=/i.test(content), `${file} no debe tener manejadores inline`);
    assert.ok(!/<div[\s>]/i.test(content), `${file} no debe usar <div> genéricos`);
    assert.ok(/<header[\s>]/i.test(content) && /<main[\s>]/i.test(content) && /<footer[\s>]/i.test(content), `${file} debe tener landmarks semánticos`);
  }
});
