# Manual del Programador — AuraFresca (Tienda Virtual de Productos Perecederos)

> Documento técnico elaborado conforme a la plantilla oficial de Taller II.

---

## 1. Descripción General del Sistema

### Objetivo de la tienda virtual de perecederos
**AuraFresca** es una aplicación web Cliente-Servidor orientada al comercio electrónico y la gestión inteligente de inventario de **productos perecederos** (frutas y verduras, lácteos y huevos, panadería artesanal, carnes y proteínas, bebidas prensadas en frío y delicatessen).

El sistema resuelve dos desafíos críticos del dominio perecedero:
1. **Para el cliente comprador:** transparencia inmediata mediante **semiótica visual** (código cromático + icono + etiqueta + medidor HTML5 `<meter>`) sobre la fecha de caducidad, días de frescura restantes, cadena de frío requerida y disponibilidad en tiempo real.
2. **Para el administrador:** control centralizado mediante CRUD de inventario, **alertas automáticas de stock mínimo**, **alertas de caducidad próxima o vencida** (con bloqueo automático de venta de lotes vencidos) y seguimiento del ciclo de vida de los pedidos.

### Stack Tecnológico Utilizado
| Capa | Tecnología | Propósito |
| :--- | :--- | :--- |
| **Frontend (Cliente)** | HTML5 Semántico puro, CSS3 modular (Design Tokens + Modo Claro/Oscuro), JavaScript ES6 Modules (`Fetch API`, `<canvas>`) | Separación estricta de estructura, presentación y lógica sin estilos ni scripts en línea. |
| **Backend (Servidor)** | Node.js (≥ 18) + Express 4 + Helmet + CORS + JWT (`jsonwebtoken`) + Google OAuth (`google-auth-library`) | API REST modular estructurada bajo el patrón **MVC** con comunicación exclusiva en **JSON** y verificación criptográfica de Google Sign-In. |
| **Base de Datos (Persistencia)** | MongoDB (driver oficial `mongodb` v6, listo para **MongoDB Atlas M0**) + Adaptador local JSON | Capa de acceso aislada mediante el patrón **DAO**, permitiendo cambiar el motor sin tocar controladores ni modelos. |
| **Despliegue en la Nube** | Render (Web Service gratuito) + MongoDB Atlas (Clúster gratuito M0) | Operación pública 24/7 con archivo declarativo `render.yaml`. |

---

## 2. Arquitectura de Software

### 2.1 Diagrama Estructural (Cliente-Servidor, MVC y DAO)

```mermaid
flowchart LR
  subgraph Cliente["Capa de Presentación (/public)"]
    HTML["HTML5 Semántico\nindex.html · producto.html\nadmin.html · cuenta.html"]
    CSS["CSS Modular\ntokens · base · components · pages"]
    JS["JS ES Modules\napi.js · state.js · semiotics.js\ncanvasPhysics.js · *Page.js"]
    HTML --> CSS
    HTML --> JS
  end

  subgraph Servidor["Capa de Lógica de Negocio (/src - Express MVC)"]
    Routes["Routes (/src/routes)\nauth · productos · inventario\ncarrito · pedidos · dashboard"]
    MW["Middleware (/src/middleware)\nJWT Auth · requireAdmin · errorHandler"]
    Ctrl["Controllers (/src/controllers)\nOrquestación HTTP y respuestas JSON"]
    Model["Models (/src/models)\nValidación, reglas de caducidad,\nstock mínimo y DTOs"]
    DAO["DAO Layer (/src/dao)\nProductoDAO · UsuarioDAO\nCarritoDAO · PedidoDAO"]
    Routes --> MW --> Ctrl
    Ctrl --> Model
    Ctrl --> DAO
  end

  subgraph DB["Capa de Persistencia (/src/config/database.js)"]
    Mongo[("MongoDB Atlas\n(Producción)")]
    Local[("local-data.json\n(Desarrollo local)")]
  end

  JS -- "HTTP / Fetch\nJSON Exclusivo" --> Routes
  DAO --> Mongo
  DAO --> Local
```

### 2.2 Patrón MVC (Modelo - Vista - Controlador)
El proyecto separa explícitamente cada responsabilidad en directorios dedicados:

* **Vistas (`/public`):** Son vistas web desacopladas servidas como archivos estáticos independientes (`.html`, `.css`, `.js`). Consumen exclusivamente los endpoints JSON del backend mediante `fetch()` desde `/public/js/api.js`. No contienen código de servidor ni estilos/scripts embebidos.
* **Controladores (`/src/controllers`):**
  * `authController.js`: Orquesta registro, inicio de sesión y consulta de perfil (`/api/auth/*`).
  * `productoController.js`: Atiende el catálogo filtrado, detalle de producto, CRUD administrativo y ajustes rápidos de stock (`/api/productos/*`, `/api/inventario/*`).
  * `carritoController.js`: Gestiona el carrito persistente por usuario autenticado y la sincronización de carrito invitado (`/api/carrito/*`).
  * `pedidoController.js`: Procesa el checkout simulado (validando stock y caducidad, descontando existencias y vaciando el carrito) y el cambio de estado administrativo (`/api/pedidos/*`).
  * `dashboardController.js`: Calcula los KPIs organizacionales, las alertas de stock mínimo/caducidad y los datos para la gráfica por categoría (`/api/dashboard/resumen`).
* **Modelos (`/src/models`):**
  * `ProductoModel.js`: Valida campos obligatorios, calcula dinámicamente `semiotica.caducidad` (`optimo`, `proximo`, `critico`, `vencido` + `diasRestantes` + `porcentajeVida`) y `semiotica.inventario` (`disponible`, `bajo`, `agotado` + `alertaActiva`).
  * `UsuarioModel.js`: Valida el registro, cifra contraseñas con `crypto.scryptSync` + salt aleatorio y proyecta DTOs seguros (sin exponer `passwordHash`).
  * `CarritoModel.js`: Valida cantidades y calcula subtotales, umbral de envío refrigerado gratis (`$90.000 COP`) y total.
  * `PedidoModel.js`: Valida datos de entrega, método de pago simulado, código único de pedido (`AF-YYYYMMDD-XXXX`) y transiciones de estado.

### 2.3 Patrón DAO (Data Access Object)
Toda lectura y escritura sobre la base de datos se concentra exclusivamente en `/src/dao/`:

* `ProductoDAO.js`, `UsuarioDAO.js`, `CarritoDAO.js`, `PedidoDAO.js`: Exponen operaciones semánticas de persistencia (`listar`, `obtenerPorId`, `obtenerPorSku`, `crear`, `actualizar`, `actualizarStock`, `eliminar`, `guardarItems`, etc.).
* `daoFactory.js`: Inyecta la instancia única de conexión (`src/config/database.js`) en los cuatro DAOs.
* `src/config/database.js`: Implementa dos adaptadores bajo la misma interfaz (`MongoCollectionAdapter` para **MongoDB / MongoDB Atlas** y `LocalJsonCollectionAdapter` para ejecución local inmediata cuando `MONGODB_URI` no está definida). Ningún controlador conoce qué motor está debajo, demostrando el desacoplamiento real del patrón DAO.

### 2.4 Flujo Completo de una Petición HTTP (Ciclo de Vida)

```mermaid
sequenceDiagram
  actor Cliente as Navegador (HTML5 + JS)
  participant API as Express Route + Middleware
  participant Ctrl as ProductoController
  participant Mod as ProductoModel
  participant DAO as ProductoDAO
  participant DB as MongoDB Atlas

  Cliente->>API: POST /api/productos (Header Bearer JWT + Body JSON)
  API->>API: authenticate() + requireAdmin()
  API->>Ctrl: crear(req, res, next)
  Ctrl->>Mod: validarParaGuardar(req.body)
  Mod-->>Ctrl: Objeto validado (o AppError 400)
  Ctrl->>DAO: obtenerPorSku(datos.sku)
  DAO->>DB: findOne({ sku })
  DB-->>DAO: null
  Ctrl->>DAO: crear(datos)
  DAO->>DB: insertOne(datos)
  DB-->>DAO: Documento persistido
  Ctrl->>Mod: toDTO(creado)
  Ctrl-->>Cliente: 201 Created { ok: true, data: productoDTO }
```

---

## 3. Modelo de Datos (NoSQL — MongoDB)

La base de datos `aurafresca_db` está organizada en **4 colecciones**. El script de validación `$jsonSchema` e índices se encuentra en `database/mongodb_setup.js`.

### 3.1 Colección `productos`
* **Índices:** `{ sku: 1 }` (único), `{ categoria: 1, fecha_caducidad: 1 }` (compuesto).
* **Relaciones:** Documentos autocontenidos con subdocumento embebido `especificaciones`.

```json
{
  "_id": "ObjectId('674d1a...')",
  "sku": "AF-LAC-005",
  "nombre": "Queso Burrata Fresca de Búfala",
  "categoria": "Lácteos y Huevos",
  "descripcion": "Elaborada artesanalmente cada mañana con leche fresca de búfala...",
  "precio": 26400,
  "stock": 4,
  "stock_minimo": 6,
  "fecha_caducidad": "2026-12-04",
  "lote": "LOT-BUR-2621",
  "origen": "Sopó, Cundinamarca",
  "temperatura_conservacion": "1°C – 4°C",
  "cadena_frio": "refrigerado",
  "presentacion": "Envase en salmuera x 250 g",
  "imagen": "/assets/products/queso-burrata.svg",
  "activo": true,
  "destacado": true,
  "especificaciones": {
    "registro_sanitario": "INVIMA-RSA-2026-508",
    "empaque": "Tarrina hermética con suero fresco",
    "certificacion": "Producción artesanal diaria"
  },
  "createdAt": "2026-12-02T18:00:00.000Z",
  "updatedAt": "2026-12-02T18:00:00.000Z"
}
```

### 3.2 Colección `usuarios`
* **Índices:** `{ email: 1 }` (único).

```json
{
  "_id": "ObjectId('674d1b...')",
  "nombre": "Camila Rojas",
  "email": "cliente@aurafresca.co",
  "passwordHash": "<salt_hex>:<scrypt_hash_hex>",
  "rol": "cliente",
  "telefono": "315 842 1920",
  "direccion": "Carrera 11 #93-52, Apto 402, Bogotá",
  "activo": true,
  "createdAt": "2026-12-02T18:00:00.000Z",
  "updatedAt": "2026-12-02T18:00:00.000Z"
}
```

### 3.3 Colección `carritos`
* **Índices:** `{ usuarioId: 1 }` (único).
* **Relaciones:** Referencia a `usuarios._id` (`usuarioId`) y a `productos._id` en cada ítem.

```json
{
  "_id": "ObjectId('674d1c...')",
  "usuarioId": "674d1b...",
  "items": [
    { "productoId": "674d1a...", "cantidad": 2 }
  ],
  "updatedAt": "2026-12-02T18:10:00.000Z"
}
```

### 3.4 Colección `pedidos`
* **Índices:** `{ usuarioId: 1, createdAt: -1 }`, `{ codigo: 1 }` (único).
* **Relaciones:** Referencia a `usuarioId` + **snapshot embebido** de `cliente`, `entrega` e `items` (para preservar el precio histórico del producto al momento de compra).

```json
{
  "_id": "ObjectId('674d1d...')",
  "codigo": "AF-20261202-7390",
  "usuarioId": "674d1b...",
  "cliente": { "nombre": "Camila Rojas", "email": "cliente@aurafresca.co" },
  "items": [
    {
      "productoId": "674d1a...",
      "nombre": "Filete de Salmón Atlántico Fresco",
      "precio": 42900,
      "cantidad": 2,
      "subtotal": 85800
    }
  ],
  "subtotal": 85800,
  "envio": 8500,
  "total": 94300,
  "metodoPago": "pse",
  "entrega": {
    "direccion": "Carrera 11 #93-52, Apto 402",
    "ciudad": "Bogotá",
    "telefono": "315 842 1920",
    "notas": "Timbrar en el apartamento 402."
  },
  "estado": "preparando",
  "createdAt": "2026-12-02T18:15:00.000Z",
  "updatedAt": "2026-12-02T18:15:00.000Z"
}
```

---

## 4. Endpoints y Rutas (API REST JSON)

Todas las respuestas siguen el contrato estándar JSON:
* **Éxito:** `{ "ok": true, "data": ..., "meta": { ... } }`
* **Error:** `{ "ok": false, "error": { "code": "...", "message": "...", "details": [...] } }`

| Método | Ruta | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Público | Verifica estado del servidor y motor DAO activo. |
| `GET` | `/api/auth/config` | Público | Retorna configuración pública de autenticación (`googleEnabled`, `googleClientId`). |
| `POST` | `/api/auth/register` | Público | Registra un nuevo cliente y devuelve `{ usuario, token }`. |
| `POST` | `/api/auth/login` | Público | Autentica cliente o admin y devuelve JWT. |
| `POST` | `/api/auth/google` | Público | Verifica ID Token de Google OAuth 2.0, crea o vincula cuenta y emite JWT. |
| `GET` | `/api/auth/me` | Autenticado | Devuelve el perfil del usuario actual según el JWT. |
| `GET` | `/api/productos` | Público | Lista el catálogo con filtros (`categoria`, `q`, `precioMin`, `precioMax`, `estadoCaducidad`, `cadenaFrio`, `soloDisponibles`, `ordenar`). |
| `GET` | `/api/productos/:id` | Público | Devuelve la ficha detallada y semiótica de un producto. |
| `POST` | `/api/productos` | Admin | Crea un nuevo producto perecedero. |
| `PUT` | `/api/productos/:id` | Admin | Actualiza completamente un producto existente. |
| `DELETE` | `/api/productos/:id` | Admin | Elimina un producto del inventario. |
| `PUT` | `/api/inventario/:id` | Admin | Alias REST para actualización de inventario del producto. |
| `PATCH` | `/api/inventario/:id/stock` | Admin | Ajuste rápido de stock enviando `{ "delta": 10 }` o `{ "stock": 25 }`. |
| `GET` | `/api/carrito` | Autenticado | Obtiene el carrito del usuario con subtotales y envío calculados. |
| `POST` | `/api/carrito` | Autenticado | Agrega producto `{ "productoId": "...", "cantidad": 1 }` validando stock y caducidad. |
| `POST` | `/api/carrito/sincronizar` | Autenticado | Fusiona el carrito invitado con el carrito persistido tras iniciar sesión. |
| `PUT` | `/api/carrito/:productoId` | Autenticado | Modifica cantidad de un ítem `{ "cantidad": 3 }`. |
| `DELETE` | `/api/carrito/:productoId` | Autenticado | Quita un ítem específico del carrito. |
| `DELETE` | `/api/carrito` | Autenticado | Vacía por completo el carrito. |
| `GET` | `/api/pedidos` | Autenticado | Lista pedidos propios (cliente) o todos los pedidos (admin). |
| `POST` | `/api/pedidos` | Autenticado | Confirma compra simulada, descuenta inventario y vacía el carrito. |
| `PATCH` | `/api/pedidos/:id/estado` | Admin | Actualiza estado del pedido (`pendiente`, `preparando`, `enviado`, `entregado`, `cancelado`). |
| `GET` | `/api/dashboard/resumen` | Admin | Retorna KPIs, alertas de stock mínimo, alertas de caducidad y datos por categoría. |

### Ejemplo de Petición y Respuesta (`POST /api/productos`)
**Request:**
```http
POST /api/productos HTTP/1.1
Authorization: Bearer <JWT_ADMIN>
Content-Type: application/json

{
  "nombre": "Fresas Orgánicas de Chía",
  "sku": "AF-FRU-099",
  "categoria": "Frutas y Verduras",
  "descripcion": "Fresas frescas seleccionadas a mano, empaque ventilado en cadena de frío.",
  "precio": 13500,
  "stock": 20,
  "stock_minimo": 6,
  "fecha_caducidad": "2026-12-08",
  "cadena_frio": "refrigerado",
  "temperatura_conservacion": "2°C – 4°C",
  "presentacion": "Caja x 400 g",
  "imagen": "/assets/products/arandanos-azules.svg"
}
```

**Response (`201 Created`):**
```json
{
  "ok": true,
  "data": {
    "id": "674d20f9...",
    "sku": "AF-FRU-099",
    "nombre": "Fresas Orgánicas de Chía",
    "precio": 13500,
    "stock": 20,
    "stock_minimo": 6,
    "fecha_caducidad": "2026-12-08",
    "semiotica": {
      "caducidad": { "diasRestantes": 6, "estado": "proximo", "porcentajeVida": 43 },
      "inventario": { "estado": "disponible", "alertaActiva": false, "porcentaje": 83 }
    }
  }
}
```

---

## 5. Estructura de Archivos y Directorios

```text
ProyectoFinal_Taller2/
├── public/                        # CAPA DE PRESENTACIÓN (Frontend desacoplado)
│   ├── index.html                 # Catálogo público HTML5 semántico puro
│   ├── producto.html              # Detalle de producto HTML5 semántico puro
│   ├── admin.html                 # Dashboard organizacional y CRUD administrativo
│   ├── cuenta.html                # Perfil de usuario e historial de pedidos
│   ├── css/
│   │   ├── tokens.css             # Sistema de diseño luminoso Antigravity + modo oscuro
│   │   ├── base.css               # Reset, accesibilidad y tipografía
│   │   ├── components.css         # Navbar, botones, semiótica, modales <dialog>, carrito <aside>
│   │   └── pages.css              # Layouts de hero, catálogo, detalle, admin y cuenta
│   ├── js/
│   │   ├── api.js                 # Cliente Fetch API (JSON exclusivo)
│   │   ├── state.js               # Estado global (sesión, carrito, tema)
│   │   ├── semiotics.js           # Generadores de badges y medidores <meter>
│   │   ├── canvasPhysics.js       # Campo de partículas interactivo estilo Antigravity
│   │   ├── ui.js                  # Componentes compartidos (auth, drawer, checkout, toasts)
│   │   ├── catalogPage.js         # Controlador cliente de index.html
│   │   ├── productPage.js         # Controlador cliente de producto.html
│   │   ├── adminPage.js           # Controlador cliente de admin.html + gráfica Canvas
│   │   └── accountPage.js         # Controlador cliente de cuenta.html
│   └── assets/products/           # 12 fotografías reales de estudio (.jpg) locales
├── src/                           # CAPA DE LÓGICA DE NEGOCIO (Backend MVC + DAO)
│   ├── app.js                     # Configuración de Express, CORS, Helmet y rutas
│   ├── server.js                  # Punto de arranque del servidor HTTP
│   ├── config/
│   │   ├── env.js                 # Lectura centralizada de variables .env
│   │   └── database.js            # Conexión MongoDB + adaptador local compatible
│   ├── models/                    # MODELOS (Validación, reglas de negocio y DTOs)
│   │   ├── ProductoModel.js
│   │   ├── UsuarioModel.js
│   │   ├── CarritoModel.js
│   │   └── PedidoModel.js
│   ├── dao/                       # PATRÓN DAO (Acceso exclusivo a la base de datos)
│   │   ├── ProductoDAO.js
│   │   ├── UsuarioDAO.js
│   │   ├── CarritoDAO.js
│   │   ├── PedidoDAO.js
│   │   └── daoFactory.js
│   ├── controllers/               # CONTROLADORES (Orquestación HTTP/JSON)
│   │   ├── authController.js
│   │   ├── productoController.js
│   │   ├── carritoController.js
│   │   ├── pedidoController.js
│   │   └── dashboardController.js
│   ├── routes/                    # Enrutadores modulares Express
│   │   ├── index.js
│   │   ├── authRoutes.js
│   │   ├── productoRoutes.js
│   │   ├── inventarioRoutes.js
│   │   ├── carritoRoutes.js
│   │   ├── pedidoRoutes.js
│   │   └── dashboardRoutes.js
│   ├── middleware/
│   │   ├── authMiddleware.js      # Verificación JWT y autorización por rol
│   │   └── errorMiddleware.js     # Manejo centralizado de errores en JSON
│   └── utils/
│       ├── AppError.js
│       └── seedData.js            # Semilla inicial (12 productos, 2 usuarios, 2 pedidos)
├── database/
│   ├── mongodb_setup.js           # Esquemas $jsonSchema e índices para MongoDB
│   ├── update_product_images.js   # Migración de imágenes reales .jpg en MongoDB Atlas
│   └── seed.js                    # Script ejecutable `npm run seed`
├── tests/
│   └── api.test.js                # Pruebas automatizadas de integración API REST
├── docs/
│   ├── MANUAL_PROGRAMADOR.md
│   ├── MANUAL_USUARIO.md
│   ├── GUIA_DESPLIEGUE.md
│   └── GUIA_SUSTENTACION.md
├── .env.example
├── render.yaml                    # Blueprint para despliegue en Render
└── package.json
```

---

## 6. Guía de Despliegue y Ejecución Local

### 6.1 Variables de Entorno (`.env`)
Copia `.env.example` a `.env` y ajusta según el entorno:

```env
PORT=3000
NODE_ENV=development
JWT_SECRET=clave_secreta_segura_para_jwt
JWT_EXPIRES_IN=24h
DB_DRIVER=auto
MONGODB_URI=mongodb+srv://<usuario>:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
MONGODB_DB_NAME=aurafresca_db
GOOGLE_CLIENT_ID=<id-cliente-oauth-google>.apps.googleusercontent.com
CORS_ORIGIN=*
```

> **Nota sobre `DB_DRIVER`:** En modo `auto`, si `MONGODB_URI` está definida el sistema se conecta directamente a **MongoDB Atlas**; si se deja vacía durante pruebas locales sin internet, utiliza automáticamente `database/local-data.json` a través de la misma interfaz DAO.

### 6.2 Ejecución Local Paso a Paso
1. Verificar Node.js v18 o superior: `node -v`
2. Instalar dependencias:
   ```bash
   npm install
   ```
3. Iniciar la aplicación:
   ```bash
   npm start
   ```
4. Abrir en el navegador: `http://localhost:3000`
5. (Opcional) Ejecutar las pruebas automatizadas:
   ```bash
   npm test
   ```

### 6.3 Despliegue en la Nube (Render + MongoDB Atlas)
Consulta el paso a paso completo en [GUIA_DESPLIEGUE.md](./GUIA_DESPLIEGUE.md).

* **Repositorio GitHub:** https://github.com/Castacod/aurafresca-taller2
* **URL pública del proyecto en la nube:** https://aurafresca-perecederos.onrender.com
* **Verificación JSON de la API en producción:** https://aurafresca-perecederos.onrender.com/api/health
* **Panel Administrativo en la nube:** https://aurafresca-perecederos.onrender.com/admin.html
* **Base de datos en la nube:** MongoDB Atlas (Clúster gratuito `M0` — base `aurafresca_db`)
