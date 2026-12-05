/**
 * Script de referencia de esquemas e índices de MongoDB (JSON Schema Validator).
 * Puede ejecutarse en mongosh sobre MongoDB Atlas o MongoDB local para reforzar
 * las reglas de validación a nivel de motor de base de datos.
 */
/* global db */

db.createCollection('productos', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['sku', 'nombre', 'categoria', 'descripcion', 'precio', 'stock', 'stock_minimo', 'fecha_caducidad', 'imagen'],
      properties: {
        sku: { bsonType: 'string' },
        nombre: { bsonType: 'string', minLength: 3, maxLength: 120 },
        categoria: { bsonType: 'string' },
        descripcion: { bsonType: 'string', minLength: 10 },
        precio: { bsonType: ['double', 'int', 'long', 'decimal'], minimum: 1 },
        stock: { bsonType: 'int', minimum: 0 },
        stock_minimo: { bsonType: 'int', minimum: 1 },
        fecha_caducidad: { bsonType: 'string', pattern: '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' },
        cadena_frio: { enum: ['refrigerado', 'ambiente', 'congelado'] },
        imagen: { bsonType: 'string' },
        activo: { bsonType: 'bool' }
      }
    }
  }
});

db.productos.createIndex({ sku: 1 }, { unique: true });
db.productos.createIndex({ categoria: 1, fecha_caducidad: 1 });

db.createCollection('usuarios', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['nombre', 'email', 'passwordHash', 'rol'],
      properties: {
        nombre: { bsonType: 'string' },
        email: { bsonType: 'string' },
        passwordHash: { bsonType: 'string' },
        rol: { enum: ['cliente', 'admin'] }
      }
    }
  }
});

db.usuarios.createIndex({ email: 1 }, { unique: true });

db.createCollection('carritos');
db.carritos.createIndex({ usuarioId: 1 }, { unique: true });

db.createCollection('pedidos');
db.pedidos.createIndex({ usuarioId: 1, createdAt: -1 });
db.pedidos.createIndex({ codigo: 1 }, { unique: true });
