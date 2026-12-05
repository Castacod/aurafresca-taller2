# Guía de Estudio para la Sustentación Individual (60% de la Nota)

Esta guía resume exactamente cómo responder y defender los **4 criterios de la rúbrica de Taller II** con calificación **Excelente (4.5 – 5.0)**.

---

## 1. Dominio de MVC y DAO (30%)

**Pregunta típica:** *"Explícame paso a paso qué ocurre cuando el administrador crea un producto o el cliente realiza un pedido."*

* **Flujo exacto en el código:**
  1. **Vista (`/public/js/adminPage.js` o `ui.js`):** Captura el `submit` del `<form>`, arma un objeto JS y llama a `api.productos.crear(payload)` en `/public/js/api.js` enviando una petición `fetch` con `Content-Type: application/json` y cabecera `Authorization: Bearer <JWT>`.
  2. **Enrutador y Middleware (`/src/routes/productoRoutes.js` + `/src/middleware/authMiddleware.js`):** Verifica el token JWT (`authenticate`) y valida que `req.user.rol === 'admin'` (`requireAdmin`).
  3. **Controlador (`/src/controllers/productoController.js`):** Recibe `req` y `res`. **No hace consultas directas a MongoDB ni escribe reglas de validación manuales ahí.** Delega la validación a `ProductoModel.validarParaGuardar(req.body)` y la persistencia a `productoDAO.crear(datos)`.
  4. **Modelo (`/src/models/ProductoModel.js`):** Valida tipos, rangos y fechas; además calcula la lógica de negocio del dominio perecedero (`calcularEstadoCaducidad` y `calcularEstadoStock`) al transformar el documento con `ProductoModel.toDTO(doc)`.
  5. **DAO (`/src/dao/ProductoDAO.js`):** Es el **único** módulo autorizado para consultar o mutar la colección `productos` (`insertOne`, `findById`, `updateById`, `deleteById`). Gracias al patrón DAO, `src/config/database.js` permite alternar entre **MongoDB Atlas** y **almacenamiento local JSON** sin modificar ni una sola línea de los controladores o modelos.

---

## 2. Separación de Responsabilidades (25%)

**Pregunta típica:** *"¿Dónde están tus estilos y scripts? ¿Por qué no pusiste `onclick` o `style=` en el HTML?"*

* En `/public/*.html` existe **cero CSS embebido** (ni `<style>` ni atributos `style=""`) y **cero JavaScript embebido** (ni `<script>` inline ni `onclick`/`onchange`).
* Los estilos se dividen modularmente en `/public/css/`:
  * `tokens.css` (variables semióticas y modo claro/oscuro),
  * `base.css` (reset y accesibilidad),
  * `components.css` (navbar, botones, badges, `<dialog>`, `<aside>`),
  * `pages.css` (layout de cada vista).
* La lógica del cliente usa **ES Modules** (`<script type="module" src="/js/...Page.js">`) y **delegación de eventos** (`addEventListener`).
* La comunicación Cliente-Servidor es **100% asíncrona con `Fetch API` y JSON exclusivo**.

---

## 3. Semántica Web HTML5 (20%)

**Pregunta típica:** *"Justifica las etiquetas HTML5 que usaste en tus vistas y por qué evitaste `<div>`."*

* **Estructura de página:** `<header>`, `<nav aria-label="...">`, `<main id="contenido-principal">`, `<section>`, `<article>` (cada tarjeta de producto, KPI, alerta y pedido), `<aside>` (guía semiótica, carrito lateral y centro de alertas) y `<footer>`.
* **Etiquetas semánticas avanzadas específicas del dominio:**
  * `<search>` para los paneles de búsqueda y filtrado.
  * `<figure>` y `<figcaption>` para fotografías de productos y el gráfico `<canvas>`.
  * `<time datetime="YYYY-MM-DD">` para fechas de caducidad y creación de pedidos (comprensible para lectores de pantalla y motores de búsqueda).
  * `<meter min="0" max="100" low="25" high="55" optimum="85">` para representar semánticamente la vida útil restante de cada perecedero.
  * `<progress>` para el avance hacia envío refrigerado gratis en el carrito.
  * `<dl>`, `<dt>`, `<dd>` para la ficha técnica del producto (origen, temperatura, lote, registro sanitario).
  * `<output aria-live="polite">` para contadores de resultados, totales monetarios y badge del carrito.
  * `<dialog>` nativo de HTML5 para modales accesibles con manejo nativo de foco y tecla `Esc`.
  * `<fieldset>` y `<legend>` para agrupar secciones de formularios.

---

## 4. Defensa y Modificación en Vivo (25%)

**Escenario típico en sustentación:** *"Agrega un nuevo campo al producto (por ejemplo `descuento` o `peso_neto_gramos`) y muéstralo en la app."*

Pasos exactos (en menos de 3 minutos):
1. **Modelo (`src/models/ProductoModel.js`):** Agregar la validación/lectura del nuevo campo en `validarParaGuardar()` y exponerlo en `toDTO()`.
2. **DAO (`src/dao/ProductoDAO.js`):** ¡No requiere cambios porque MongoDB almacena el documento JSON devuelto por el modelo! (Este es un gran punto a destacar sobre la flexibilidad de NoSQL + DAO).
3. **Formulario Admin (`public/admin.html` y `public/js/adminPage.js`):** Agregar el `<input>` dentro de `#form-product` y leerlo en el `submit` handler con `fd.get('nuevo_campo')`.
4. **Vista Cliente (`public/js/catalogPage.js` o `public/js/productPage.js`):** Renderizar el campo usando `escapeHTML(p.nuevo_campo)`.
