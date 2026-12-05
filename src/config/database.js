const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { MongoClient, ObjectId } = require('mongodb');
const env = require('./env');

/**
 * Adaptador de colección para MongoDB (Atlas o instancia local).
 * Encapsula las operaciones nativas del driver oficial de MongoDB.
 */
class MongoCollectionAdapter {
  constructor(collection) {
    this.collection = collection;
  }

  _normalizeId(id) {
    if (!id) return null;
    if (ObjectId.isValid(id) && String(new ObjectId(id)) === String(id)) {
      return new ObjectId(id);
    }
    return String(id);
  }

  _serialize(doc) {
    if (!doc) return null;
    const { _id, ...rest } = doc;
    return { id: String(_id), ...rest };
  }

  async find(filter = {}, options = {}) {
    let cursor = this.collection.find(filter);
    if (options.sort) cursor = cursor.sort(options.sort);
    if (options.limit) cursor = cursor.limit(options.limit);
    const docs = await cursor.toArray();
    return docs.map((d) => this._serialize(d));
  }

  async findOne(filter = {}) {
    const doc = await this.collection.findOne(filter);
    return this._serialize(doc);
  }

  async findById(id) {
    const normalized = this._normalizeId(id);
    if (!normalized) return null;
    const doc = await this.collection.findOne({ _id: normalized });
    return this._serialize(doc);
  }

  async insertOne(document) {
    const now = new Date().toISOString();
    const payload = { ...document, createdAt: document.createdAt || now, updatedAt: now };
    const result = await this.collection.insertOne(payload);
    return this._serialize({ _id: result.insertedId, ...payload });
  }

  async updateById(id, updateFields) {
    const normalized = this._normalizeId(id);
    if (!normalized) return null;
    const payload = { ...updateFields, updatedAt: new Date().toISOString() };
    const updated = await this.collection.findOneAndUpdate(
      { _id: normalized },
      { $set: payload },
      { returnDocument: 'after' }
    );
    return this._serialize(updated);
  }

  async upsertOne(filter, document) {
    const now = new Date().toISOString();
    const updated = await this.collection.findOneAndUpdate(
      filter,
      {
        $set: { ...document, updatedAt: now },
        $setOnInsert: { createdAt: now }
      },
      { upsert: true, returnDocument: 'after' }
    );
    return this._serialize(updated);
  }

  async deleteById(id) {
    const normalized = this._normalizeId(id);
    if (!normalized) return false;
    const result = await this.collection.deleteOne({ _id: normalized });
    return result.deletedCount > 0;
  }

  async countDocuments(filter = {}) {
    return this.collection.countDocuments(filter);
  }
}

/**
 * Adaptador local en disco (JSON persistente) compatible con la misma interfaz del DAO.
 * Permite probar y sustentar en cualquier máquina incluso si aún no se ha configurado MONGODB_URI.
 */
class LocalJsonStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.data = this._load();
  }

  _load() {
    try {
      if (fs.existsSync(this.filePath)) {
        return JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      }
    } catch (_err) {
      // Si el archivo está dañado, reinicia estructura limpia
    }
    return { productos: [], usuarios: [], carritos: [], pedidos: [] };
  }

  _persist() {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf8');
  }

  getCollection(name) {
    if (!Array.isArray(this.data[name])) {
      this.data[name] = [];
    }
    return new LocalJsonCollectionAdapter(this, name);
  }
}

class LocalJsonCollectionAdapter {
  constructor(store, name) {
    this.store = store;
    this.name = name;
  }

  _matches(doc, filter = {}) {
    return Object.entries(filter).every(([key, expected]) => {
      const value = doc[key];
      if (expected && typeof expected === 'object' && !Array.isArray(expected)) {
        if ('$eq' in expected) return value === expected.$eq;
        if ('$ne' in expected) return value !== expected.$ne;
        if ('$gte' in expected && !(value >= expected.$gte)) return false;
        if ('$lte' in expected && !(value <= expected.$lte)) return false;
        if ('$gt' in expected && !(value > expected.$gt)) return false;
        if ('$lt' in expected && !(value < expected.$lt)) return false;
        return true;
      }
      return value === expected;
    });
  }

  async find(filter = {}, options = {}) {
    let list = this.store.data[this.name].filter((doc) => this._matches(doc, filter));
    if (options.sort) {
      const [[field, dir]] = Object.entries(options.sort);
      list = [...list].sort((a, b) => {
        if (a[field] === b[field]) return 0;
        return (a[field] > b[field] ? 1 : -1) * (dir >= 0 ? 1 : -1);
      });
    }
    if (options.limit) {
      list = list.slice(0, options.limit);
    }
    return list.map((d) => ({ ...d }));
  }

  async findOne(filter = {}) {
    const found = this.store.data[this.name].find((doc) => this._matches(doc, filter));
    return found ? { ...found } : null;
  }

  async findById(id) {
    const found = this.store.data[this.name].find((doc) => doc.id === String(id));
    return found ? { ...found } : null;
  }

  async insertOne(document) {
    const now = new Date().toISOString();
    const id = document.id || crypto.randomBytes(12).toString('hex');
    const created = {
      ...document,
      id,
      createdAt: document.createdAt || now,
      updatedAt: now
    };
    this.store.data[this.name].push(created);
    this.store._persist();
    return { ...created };
  }

  async updateById(id, updateFields) {
    const idx = this.store.data[this.name].findIndex((doc) => doc.id === String(id));
    if (idx === -1) return null;
    const updated = {
      ...this.store.data[this.name][idx],
      ...updateFields,
      id: this.store.data[this.name][idx].id,
      updatedAt: new Date().toISOString()
    };
    this.store.data[this.name][idx] = updated;
    this.store._persist();
    return { ...updated };
  }

  async upsertOne(filter, document) {
    const idx = this.store.data[this.name].findIndex((doc) => this._matches(doc, filter));
    const now = new Date().toISOString();
    if (idx === -1) {
      return this.insertOne({ ...filter, ...document });
    }
    const updated = {
      ...this.store.data[this.name][idx],
      ...document,
      updatedAt: now
    };
    this.store.data[this.name][idx] = updated;
    this.store._persist();
    return { ...updated };
  }

  async deleteById(id) {
    const before = this.store.data[this.name].length;
    this.store.data[this.name] = this.store.data[this.name].filter((doc) => doc.id !== String(id));
    const deleted = this.store.data[this.name].length < before;
    if (deleted) this.store._persist();
    return deleted;
  }

  async countDocuments(filter = {}) {
    return this.store.data[this.name].filter((doc) => this._matches(doc, filter)).length;
  }
}

/**
 * Administrador Singleton de la conexión de base de datos.
 */
class DatabaseConnection {
  constructor() {
    this.client = null;
    this.db = null;
    this.localStore = null;
    this.activeDriver = null;
  }

  async connect(customLocalFilePath = null) {
    if (this.activeDriver) return this;

    const wantsMongo =
      env.dbDriver === 'mongodb' || (env.dbDriver === 'auto' && Boolean(env.mongodbUri));

    if (wantsMongo) {
      if (!env.mongodbUri) {
        throw new Error('DB_DRIVER=mongodb requiere definir MONGODB_URI en el archivo .env');
      }
      this.client = new MongoClient(env.mongodbUri, {
        serverSelectionTimeoutMS: 8000
      });
      await this.client.connect();
      this.db = this.client.db(env.mongodbDbName);
      this.activeDriver = 'mongodb';

      // Índices únicos y de consulta frecuente en MongoDB
      await Promise.all([
        this.db.collection('usuarios').createIndex({ email: 1 }, { unique: true }),
        this.db.collection('productos').createIndex({ sku: 1 }, { unique: true }),
        this.db.collection('productos').createIndex({ categoria: 1, fecha_caducidad: 1 }),
        this.db.collection('carritos').createIndex({ usuarioId: 1 }, { unique: true }),
        this.db.collection('pedidos').createIndex({ usuarioId: 1, createdAt: -1 })
      ]);

      return this;
    }

    const storagePath =
      customLocalFilePath || path.resolve(process.cwd(), 'database', 'local-data.json');
    this.localStore = new LocalJsonStore(storagePath);
    this.activeDriver = 'local-json';
    return this;
  }

  collection(name) {
    if (this.activeDriver === 'mongodb') {
      return new MongoCollectionAdapter(this.db.collection(name));
    }
    if (this.activeDriver === 'local-json') {
      return this.localStore.getCollection(name);
    }
    throw new Error('La base de datos aún no está conectada. Llama a connect() primero.');
  }

  getInfo() {
    return {
      driver: this.activeDriver,
      database: this.activeDriver === 'mongodb' ? env.mongodbDbName : 'local-data.json'
    };
  }

  async close() {
    if (this.client) {
      await this.client.close();
    }
    this.client = null;
    this.db = null;
    this.localStore = null;
    this.activeDriver = null;
  }
}

module.exports = new DatabaseConnection();
