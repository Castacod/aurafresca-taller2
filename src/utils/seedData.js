const UsuarioModel = require('../models/UsuarioModel');
const { productoDAO, usuarioDAO, pedidoDAO } = require('../dao/daoFactory');

function fechaRelativa(diasDesdeHoy) {
  const d = new Date();
  d.setDate(d.getDate() + diasDesdeHoy);
  return d.toISOString().slice(0, 10);
}

/**
 * Carga inicial idempotente de usuarios de prueba, catálogo de perecederos y pedidos de muestra.
 * Garantiza que el docente encuentre datos realistas y todos los estados semióticos activos.
 */
async function seedInitialData() {
  const usuariosCount = await usuarioDAO.contar();
  let clienteDemo = null;

  if (usuariosCount === 0) {
    await usuarioDAO.crear({
      nombre: 'Laura Méndez (Admin)',
      email: 'admin@aurafresca.co',
      passwordHash: UsuarioModel.hashPassword('Admin2026*'),
      rol: 'admin',
      telefono: '310 555 0199',
      direccion: 'Centro Logístico Frío Norte, Calle 127 #15-40, Bogotá',
      activo: true
    });

    clienteDemo = await usuarioDAO.crear({
      nombre: 'Camila Rojas',
      email: 'cliente@aurafresca.co',
      passwordHash: UsuarioModel.hashPassword('Cliente2026*'),
      rol: 'cliente',
      telefono: '315 842 1920',
      direccion: 'Carrera 11 #93-52, Apto 402, Bogotá',
      activo: true
    });
  } else {
    clienteDemo = await usuarioDAO.obtenerPorEmail('cliente@aurafresca.co');
  }

  const productosCount = await productoDAO.contar();
  const productosCreados = [];

  if (productosCount === 0) {
    const catalogoInicial = [
      {
        sku: 'AF-FRU-001',
        nombre: 'Aguacate Hass Orgánico Seleccionado',
        categoria: 'Frutas y Verduras',
        descripcion: 'Aguacates Hass cosechados en punto óptimo de materia seca en los Andes antioqueños. Pulpa cremosa rica en ácidos grasos omega-9, trazabilidad directa de finca.',
        precio: 14900,
        stock: 28,
        stock_minimo: 8,
        fecha_caducidad: fechaRelativa(9),
        lote: 'LOT-HAS-2604',
        origen: 'El Retiro, Antioquia',
        temperatura_conservacion: '12°C – 16°C',
        cadena_frio: 'ambiente',
        presentacion: 'Malla x 750 g (4 uds)',
        imagen: '/assets/products/aguacate-hass.svg',
        activo: true,
        destacado: true,
        especificaciones: {
          registro_sanitario: 'ICA-ECO-2026-011',
          empaque: 'Malla de fibra vegetal compostable',
          certificacion: 'Orgánico Certificado BPA'
        }
      },
      {
        sku: 'AF-FRU-002',
        nombre: 'Arándanos Azules de Alta Montaña',
        categoria: 'Frutas y Verduras',
        descripcion: 'Arándanos frescos recién recolectados a 2.600 m s. n. m., calibre grande, alto poder antioxidante y dulzor balanceado. Empaque ventilado con control de humedad.',
        precio: 16500,
        stock: 5,
        stock_minimo: 8,
        fecha_caducidad: fechaRelativa(3),
        lote: 'LOT-ARA-2612',
        origen: 'Guasca, Cundinamarca',
        temperatura_conservacion: '2°C – 4°C',
        cadena_frio: 'refrigerado',
        presentacion: 'Clamshell x 250 g',
        imagen: '/assets/products/arandanos-azules.svg',
        activo: true,
        destacado: true,
        especificaciones: {
          registro_sanitario: 'ICA-FRU-2026-084',
          empaque: 'PET reciclado microperforado',
          certificacion: 'Cosecha del día'
        }
      },
      {
        sku: 'AF-FRU-003',
        nombre: 'Mix de Hojas Verdes Hidropónicas',
        categoria: 'Frutas y Verduras',
        descripcion: 'Mezcla viva de rúgula baby, espinaca tierna y mizuna cultivada en sistema hidropónico sin pesticidas. Lista para consumir, triple lavado con agua ozonizada.',
        precio: 9800,
        stock: 19,
        stock_minimo: 6,
        fecha_caducidad: fechaRelativa(5),
        lote: 'LOT-HID-2618',
        origen: 'Chía, Cundinamarca',
        temperatura_conservacion: '2°C – 4°C',
        cadena_frio: 'refrigerado',
        presentacion: 'Bolsa atmósfera modificada x 200 g',
        imagen: '/assets/products/hojas-verdes.svg',
        activo: true,
        destacado: false,
        especificaciones: {
          registro_sanitario: 'INVIMA-RSA-2026-209',
          empaque: 'Bolsa transpirable bio-film',
          certificacion: 'Hidroponía 100% libre de agroquímicos'
        }
      },
      {
        sku: 'AF-LAC-004',
        nombre: 'Yogur Griego Artesanal Sin Azúcar',
        categoria: 'Lácteos y Huevos',
        descripcion: 'Fermentado lentamente durante 18 horas con cultivos probióticos vivos (L. acidophilus y Bifidus) y leche de pastoreo libre. Textura sedosa con 12 g de proteína por porción.',
        precio: 18900,
        stock: 22,
        stock_minimo: 6,
        fecha_caducidad: fechaRelativa(11),
        lote: 'LOT-YOG-2607',
        origen: 'Ubaté, Cundinamarca',
        temperatura_conservacion: '2°C – 4°C',
        cadena_frio: 'refrigerado',
        presentacion: 'Frasco de vidrio x 500 g',
        imagen: '/assets/products/yogur-griego.svg',
        activo: true,
        destacado: true,
        especificaciones: {
          registro_sanitario: 'INVIMA-RSA-2026-412',
          empaque: 'Vidrio retornable con sello térmico',
          certificacion: 'Leche A2A2 de libre pastoreo'
        }
      },
      {
        sku: 'AF-LAC-005',
        nombre: 'Queso Burrata Fresca de Búfala',
        categoria: 'Lácteos y Huevos',
        descripcion: 'Elaborada artesanalmente cada mañana con leche fresca de búfala: exterior delicado de pasta hilada y corazón cremoso de stracciatella. Requiere cadena de frío continua.',
        precio: 26400,
        stock: 4,
        stock_minimo: 6,
        fecha_caducidad: fechaRelativa(2),
        lote: 'LOT-BUR-2621',
        origen: 'Sopó, Cundinamarca',
        temperatura_conservacion: '1°C – 4°C',
        cadena_frio: 'refrigerado',
        presentacion: 'Envase en salmuera x 250 g',
        imagen: '/assets/products/queso-burrata.svg',
        activo: true,
        destacado: true,
        especificaciones: {
          registro_sanitario: 'INVIMA-RSA-2026-508',
          empaque: 'Tarrina hermética con suero fresco',
          certificacion: 'Producción artesanal diaria'
        }
      },
      {
        sku: 'AF-LAC-006',
        nombre: 'Huevos Orgánicos de Gallina Feliz',
        categoria: 'Lácteos y Huevos',
        descripcion: 'Huevos AA de yema intensa provenientes de gallinas en pastoreo rotacional alimentadas con granos libres de antibióticos y hormonas.',
        precio: 15200,
        stock: 34,
        stock_minimo: 10,
        fecha_caducidad: fechaRelativa(14),
        lote: 'LOT-HUE-2603',
        origen: 'Subachoque, Cundinamarca',
        temperatura_conservacion: '10°C – 18°C',
        cadena_frio: 'ambiente',
        presentacion: 'Estuche biodegradable x 12 uds',
        imagen: '/assets/products/huevos-felices.svg',
        activo: true,
        destacado: false,
        especificaciones: {
          registro_sanitario: 'ICA-AVI-2026-330',
          empaque: 'Pulpa moldeada 100% reciclada',
          certificacion: 'Bienestar Animal Certificado'
        }
      },
      {
        sku: 'AF-PAN-007',
        nombre: 'Pan de Masa Madre Fermentación 36h',
        categoria: 'Panadería Artesanal',
        descripcion: 'Hogaza rústica de harina orgánica molida a la piedra, fermentación natural lenta de 36 horas en frío. Corteza crujiente y miga alveolada de alta digestibilidad.',
        precio: 17500,
        stock: 11,
        stock_minimo: 5,
        fecha_caducidad: fechaRelativa(4),
        lote: 'LOT-PAN-2619',
        origen: 'Obrador AuraFresca, Bogotá',
        temperatura_conservacion: '16°C – 20°C',
        cadena_frio: 'ambiente',
        presentacion: 'Hogaza entera x 650 g',
        imagen: '/assets/products/pan-masa-madre.svg',
        activo: true,
        destacado: true,
        especificaciones: {
          registro_sanitario: 'INVIMA-NSA-2026-118',
          empaque: 'Bolsa de papel kraft respirable',
          certificacion: '0% conservantes, masa madre natural'
        }
      },
      {
        sku: 'AF-CAR-008',
        nombre: 'Filete de Salmón Atlántico Fresco',
        categoria: 'Carnes y Proteínas',
        descripcion: 'Porciones premium de salmón sin espinas, cortadas a cuchillo y selladas al vacío en atmósfera controlada. Alto contenido de EPA y DHA, cadena de frío certificada.',
        precio: 42900,
        stock: 14,
        stock_minimo: 5,
        fecha_caducidad: fechaRelativa(6),
        lote: 'LOT-SAL-2615',
        origen: 'Patagonia Sur (importación aérea diaria)',
        temperatura_conservacion: '0°C – 2°C',
        cadena_frio: 'refrigerado',
        presentacion: '2 filetes al vacío x 400 g',
        imagen: '/assets/products/filete-salmon.svg',
        activo: true,
        destacado: true,
        especificaciones: {
          registro_sanitario: 'INVIMA-RSA-2026-771',
          empaque: 'Skin-pack al vacío grado alimenticio',
          certificacion: 'Acuicultura Sostenible ASC'
        }
      },
      {
        sku: 'AF-CAR-009',
        nombre: 'Pechuga de Pollo Campesino Congelado IQF',
        categoria: 'Carnes y Proteínas',
        descripcion: 'Cortes de pechuga sin piel de pollo criado en libertad, ultracongelación rápida IQF que preserva intacta la estructura celular y jugosidad natural.',
        precio: 24800,
        stock: 0,
        stock_minimo: 6,
        fecha_caducidad: fechaRelativa(25),
        lote: 'LOT-POL-2601',
        origen: 'Villeta, Cundinamarca',
        temperatura_conservacion: '-18°C',
        cadena_frio: 'congelado',
        presentacion: 'Empaque térmico x 600 g',
        imagen: '/assets/products/pechuga-pollo.svg',
        activo: true,
        destacado: false,
        especificaciones: {
          registro_sanitario: 'INVIMA-RSA-2026-615',
          empaque: 'Bolsa hermética barrera de oxígeno',
          certificacion: 'Libre de antibióticos'
        }
      },
      {
        sku: 'AF-BEB-010',
        nombre: 'Jugo Prensado en Frío Verde Detox',
        categoria: 'Bebidas Frescas',
        descripcion: 'Prensado hidráulico en frío de apio orgánico, espinaca, pepino cohombro, manzana verde, jengibre y limón tahití. Sin pasteurización térmica ni azúcares añadidos.',
        precio: 12400,
        stock: 16,
        stock_minimo: 6,
        fecha_caducidad: fechaRelativa(3),
        lote: 'LOT-JUG-2622',
        origen: 'Planta Cold-Press AuraFresca',
        temperatura_conservacion: '2°C – 4°C',
        cadena_frio: 'refrigerado',
        presentacion: 'Botella vidrio x 350 ml',
        imagen: '/assets/products/jugo-verde.svg',
        activo: true,
        destacado: false,
        especificaciones: {
          registro_sanitario: 'INVIMA-RSA-2026-845',
          empaque: 'Botella vidrio UV-protect',
          certificacion: '100% prensado en frío HPP'
        }
      },
      {
        sku: 'AF-BEB-011',
        nombre: 'Kombucha Viva de Maracuyá y Cúrcuma',
        categoria: 'Bebidas Frescas',
        descripcion: 'Té verde fermentado naturalmente con cultivo SCOBY, infusionado con pulpa fresca de maracuyá y raíz de cúrcuma. Efervescencia natural y probióticos activos.',
        precio: 11800,
        stock: 25,
        stock_minimo: 8,
        fecha_caducidad: fechaRelativa(16),
        lote: 'LOT-KOM-2609',
        origen: 'Rionegro, Antioquia',
        temperatura_conservacion: '2°C – 6°C',
        cadena_frio: 'refrigerado',
        presentacion: 'Botella ámbar x 330 ml',
        imagen: '/assets/products/kombucha-maracuya.svg',
        activo: true,
        destacado: false,
        especificaciones: {
          registro_sanitario: 'INVIMA-RSA-2026-901',
          empaque: 'Vidrio ámbar protector de probióticos',
          certificacion: 'Fermentación viva artesanal'
        }
      },
      {
        sku: 'AF-DEL-012',
        nombre: 'Hummus Artesanal de Garbanzo y Tahini',
        categoria: 'Delicatessen',
        descripcion: 'Crema mediterránea preparada con garbanzos remojados 24h, pasta de ajonjolí tostado, aceite de oliva extra virgen prensado en frío y toque de limón fresco.',
        precio: 14200,
        stock: 3,
        stock_minimo: 5,
        fecha_caducidad: fechaRelativa(-1),
        lote: 'LOT-HUM-2598',
        origen: 'Cocina Central AuraFresca',
        temperatura_conservacion: '2°C – 4°C',
        cadena_frio: 'refrigerado',
        presentacion: 'Tarro hermético x 250 g',
        imagen: '/assets/products/hummus-artesanal.svg',
        activo: true,
        destacado: false,
        especificaciones: {
          registro_sanitario: 'INVIMA-RSA-2026-934',
          empaque: 'Envase BPA-Free reciclable',
          certificacion: '100% vegetal, sin preservantes'
        }
      }
    ];

    for (const item of catalogoInicial) {
      const creado = await productoDAO.crear(item);
      productosCreados.push(creado);
    }
  }

  const pedidosCount = await pedidoDAO.contar();
  if (pedidosCount === 0 && clienteDemo && productosCreados.length >= 4) {
    const p1 = productosCreados[0];
    const p4 = productosCreados[3];
    const p7 = productosCreados[6];
    const p8 = productosCreados[7];

    await pedidoDAO.crear({
      codigo: 'AF-20261201-4821',
      usuarioId: clienteDemo.id,
      cliente: {
        nombre: clienteDemo.nombre,
        email: clienteDemo.email
      },
      items: [
        {
          productoId: p1.id,
          nombre: p1.nombre,
          precio: p1.precio,
          cantidad: 2,
          subtotal: p1.precio * 2
        },
        {
          productoId: p4.id,
          nombre: p4.nombre,
          precio: p4.precio,
          cantidad: 1,
          subtotal: p4.precio
        }
      ],
      subtotal: p1.precio * 2 + p4.precio,
      envio: 8500,
      total: p1.precio * 2 + p4.precio + 8500,
      metodoPago: 'tarjeta',
      entrega: {
        direccion: clienteDemo.direccion,
        ciudad: 'Bogotá',
        telefono: clienteDemo.telefono,
        notas: 'Entregar en portería con bolsa térmica.'
      },
      estado: 'entregado'
    });

    await pedidoDAO.crear({
      codigo: 'AF-20261202-7390',
      usuarioId: clienteDemo.id,
      cliente: {
        nombre: clienteDemo.nombre,
        email: clienteDemo.email
      },
      items: [
        {
          productoId: p8.id,
          nombre: p8.nombre,
          precio: p8.precio,
          cantidad: 2,
          subtotal: p8.precio * 2
        },
        {
          productoId: p7.id,
          nombre: p7.nombre,
          precio: p7.precio,
          cantidad: 1,
          subtotal: p7.precio
        }
      ],
      subtotal: p8.precio * 2 + p7.precio,
      envio: 0,
      total: p8.precio * 2 + p7.precio,
      metodoPago: 'pse',
      entrega: {
        direccion: clienteDemo.direccion,
        ciudad: 'Bogotá',
        telefono: clienteDemo.telefono,
        notas: 'Timbrar en el apartamento 402.'
      },
      estado: 'preparando'
    });
  }
}

module.exports = { seedInitialData };
