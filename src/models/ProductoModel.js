const AppError = require('../utils/AppError');

const CATEGORIAS_VALIDAS = [
  'Frutas y Verduras',
  'Lácteos y Huevos',
  'Panadería Artesanal',
  'Carnes y Proteínas',
  'Bebidas Frescas',
  'Delicatessen'
];

const CADENA_FRIO_VALIDA = ['refrigerado', 'ambiente', 'congelado'];

/**
 * Modelo de Dominio: Producto Perecedero (Capa M de MVC).
 * Encapsula reglas de negocio, validación de campos y cálculos semánticos
 * de caducidad y nivel de stock. NO contiene lógica de base de datos ni HTTP.
 */
class ProductoModel {
  static get CATEGORIAS() {
    return CATEGORIAS_VALIDAS;
  }

  static get CADENA_FRIO() {
    return CADENA_FRIO_VALIDA;
  }

  /**
   * Calcula los días restantes hasta la fecha de caducidad y clasifica el estado semiótico.
   * @param {string} fechaCaducidad ISO YYYY-MM-DD
   */
  static calcularEstadoCaducidad(fechaCaducidad) {
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);

    const fecha = new Date(`${String(fechaCaducidad).slice(0, 10)}T00:00:00`);
    if (Number.isNaN(fecha.getTime())) {
      return { diasRestantes: 0, estado: 'vencido', porcentajeVida: 0 };
    }

    const diffMs = fecha.getTime() - hoy.getTime();
    const diasRestantes = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

    let estado = 'optimo';
    if (diasRestantes <= 0) {
      estado = 'vencido';
    } else if (diasRestantes <= 3) {
      estado = 'critico';
    } else if (diasRestantes <= 7) {
      estado = 'proximo';
    }

    // Porcentaje normalizado sobre una ventana de referencia de 14 días para medidores <meter>
    const porcentajeVida = Math.max(0, Math.min(100, Math.round((diasRestantes / 14) * 100)));

    return { diasRestantes, estado, porcentajeVida };
  }

  /**
   * Evalúa el estado semiótico del inventario en función del stock mínimo configurado.
   */
  static calcularEstadoStock(stock, stockMinimo) {
    const actual = Number(stock) || 0;
    const minimo = Number(stockMinimo) || 5;

    if (actual <= 0) {
      return { estado: 'agotado', alertaActiva: true, porcentaje: 0 };
    }
    if (actual <= minimo) {
      return {
        estado: 'bajo',
        alertaActiva: true,
        porcentaje: Math.min(100, Math.round((actual / Math.max(minimo * 3, 1)) * 100))
      };
    }
    return {
      estado: 'disponible',
      alertaActiva: false,
      porcentaje: Math.min(100, Math.round((actual / Math.max(minimo * 4, 20)) * 100))
    };
  }

  /**
   * Enriquece un documento de producto proveniente del DAO con métricas calculadas para JSON.
   */
  static toDTO(doc) {
    if (!doc) return null;
    const id = doc.id || (doc._id ? String(doc._id) : null);
    const caducidad = ProductoModel.calcularEstadoCaducidad(doc.fecha_caducidad);
    const inventario = ProductoModel.calcularEstadoStock(doc.stock, doc.stock_minimo);

    return {
      id,
      sku: doc.sku,
      nombre: doc.nombre,
      categoria: doc.categoria,
      descripcion: doc.descripcion,
      precio: Number(doc.precio),
      stock: Number(doc.stock),
      stock_minimo: Number(doc.stock_minimo),
      fecha_caducidad: String(doc.fecha_caducidad).slice(0, 10),
      lote: doc.lote || 'LOTE-2026-01',
      origen: doc.origen || 'Productores locales certificados',
      temperatura_conservacion: doc.temperatura_conservacion || '2°C – 4°C',
      cadena_frio: doc.cadena_frio || 'refrigerado',
      presentacion: doc.presentacion || 'Unidad',
      imagen: doc.imagen || '/assets/products/aguacate-hass.jpg',
      activo: doc.activo !== false,
      destacado: Boolean(doc.destacado),
      especificaciones: doc.especificaciones || {},
      semiotica: {
        caducidad,
        inventario
      },
      createdAt: doc.createdAt || null,
      updatedAt: doc.updatedAt || null
    };
  }

  /**
   * Valida y normaliza datos para creación o actualización de un producto perecedero.
   */
  static validarParaGuardar(payload, isUpdate = false) {
    const errores = [];
    const data = {};

    if (!isUpdate || payload.nombre !== undefined) {
      const nombre = String(payload.nombre || '').trim();
      if (nombre.length < 3 || nombre.length > 120) {
        errores.push('El nombre debe tener entre 3 y 120 caracteres.');
      } else {
        data.nombre = nombre;
      }
    }

    if (!isUpdate || payload.sku !== undefined) {
      const sku = String(payload.sku || `AF-${Date.now().toString().slice(-6)}`).trim().toUpperCase();
      if (sku.length < 3 || sku.length > 32) {
        errores.push('El SKU debe tener entre 3 y 32 caracteres.');
      } else {
        data.sku = sku;
      }
    }

    if (!isUpdate || payload.categoria !== undefined) {
      const categoria = String(payload.categoria || '').trim();
      if (!CATEGORIAS_VALIDAS.includes(categoria)) {
        errores.push(`La categoría debe ser una de: ${CATEGORIAS_VALIDAS.join(', ')}.`);
      } else {
        data.categoria = categoria;
      }
    }

    if (!isUpdate || payload.descripcion !== undefined) {
      const descripcion = String(payload.descripcion || '').trim();
      if (descripcion.length < 10 || descripcion.length > 1000) {
        errores.push('La descripción debe tener entre 10 y 1000 caracteres.');
      } else {
        data.descripcion = descripcion;
      }
    }

    if (!isUpdate || payload.precio !== undefined) {
      const precio = Number(payload.precio);
      if (!Number.isFinite(precio) || precio <= 0) {
        errores.push('El precio debe ser un número mayor a 0.');
      } else {
        data.precio = Math.round(precio * 100) / 100;
      }
    }

    if (!isUpdate || payload.stock !== undefined) {
      const stock = Number.parseInt(payload.stock, 10);
      if (!Number.isInteger(stock) || stock < 0) {
        errores.push('El stock debe ser un número entero mayor o igual a 0.');
      } else {
        data.stock = stock;
      }
    }

    if (!isUpdate || payload.stock_minimo !== undefined) {
      const stockMinimo = Number.parseInt(payload.stock_minimo ?? 5, 10);
      if (!Number.isInteger(stockMinimo) || stockMinimo < 1) {
        errores.push('El stock mínimo debe ser un entero mayor o igual a 1.');
      } else {
        data.stock_minimo = stockMinimo;
      }
    }

    if (!isUpdate || payload.fecha_caducidad !== undefined) {
      const rawDate = String(payload.fecha_caducidad || '').trim().slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate) || Number.isNaN(Date.parse(rawDate))) {
        errores.push('La fecha de caducidad debe tener formato válido YYYY-MM-DD.');
      } else {
        data.fecha_caducidad = rawDate;
      }
    }

    if (!isUpdate || payload.imagen !== undefined) {
      const imagen = String(payload.imagen || '').trim();
      const esRutaLocal = imagen.startsWith('/assets/');
      const esUrlHttp = /^https?:\/\/.+/i.test(imagen);
      const esDataUrl = /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(imagen);

      if (!imagen) {
        errores.push('La imagen del producto es obligatoria.');
      } else if (!esRutaLocal && !esUrlHttp && !esDataUrl) {
        errores.push('La imagen debe ser un archivo subido válido (JPG/PNG/WebP), una URL http(s) o una ruta local.');
      } else if (imagen.length > 3_500_000) {
        errores.push('La imagen supera el tamaño máximo permitido (3.5 MB).');
      } else {
        data.imagen = imagen;
      }
    }

    if (payload.lote !== undefined || !isUpdate) {
      data.lote = String(payload.lote || `LOT-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`).trim();
    }
    if (payload.origen !== undefined || !isUpdate) {
      data.origen = String(payload.origen || 'Sabana de Bogotá, Colombia').trim();
    }
    if (payload.temperatura_conservacion !== undefined || !isUpdate) {
      data.temperatura_conservacion = String(payload.temperatura_conservacion || '2°C – 4°C').trim();
    }
    if (payload.cadena_frio !== undefined || !isUpdate) {
      const cadena = String(payload.cadena_frio || 'refrigerado').toLowerCase();
      data.cadena_frio = CADENA_FRIO_VALIDA.includes(cadena) ? cadena : 'refrigerado';
    }
    if (payload.presentacion !== undefined || !isUpdate) {
      data.presentacion = String(payload.presentacion || '500 g').trim();
    }
    if (payload.activo !== undefined) {
      data.activo = Boolean(payload.activo);
    } else if (!isUpdate) {
      data.activo = true;
    }
    if (payload.destacado !== undefined) {
      data.destacado = Boolean(payload.destacado);
    } else if (!isUpdate) {
      data.destacado = false;
    }

    if (payload.especificaciones !== undefined && typeof payload.especificaciones === 'object') {
      data.especificaciones = payload.especificaciones;
    } else if (!isUpdate) {
      data.especificaciones = {
        registro_sanitario: 'INVIMA-RSA-2026-00412',
        empaque: 'Biodegradable sellado al vacío',
        cosecha_o_produccion: 'Lote fresco de distribución directa'
      };
    }

    if (errores.length > 0) {
      throw new AppError('Datos de producto inválidos.', 400, 'VALIDATION_ERROR', errores);
    }

    return data;
  }
}

module.exports = ProductoModel;
