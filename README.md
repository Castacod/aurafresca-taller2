# AuraFresca — Tienda Virtual de Productos Perecederos (Proyecto Final Taller II)

Aplicación web Cliente-Servidor completa con separación estricta entre capa de presentación (`/public`) y lógica de negocio (`/src`), construida bajo los patrones **MVC (Modelo-Vista-Controlador)** y **DAO (Data Access Object)** con **Node.js + Express + MongoDB** y comunicación exclusiva en **JSON**.

## Características Principales

### Módulo Público (Cliente / Comprador)
* **Diseño Luminoso Interactivo & Semiótica Visual:** Estética arquitectónica limpia con modo claro/oscuro, campo interactivo de partículas en `<canvas>` y señalización inequívoca de frescura (`Óptimo`, `Pronto`, `Urgente`, `Vencido`), cadena de frío y stock.
* **Catálogo Dinámico y Filtros Avanzados:** Búsqueda en tiempo real, categorías, estado de caducidad, cadena de frío, disponibilidad y ordenamiento.
* **Detalle de Producto (`producto.html`):** Ficha técnica con trazabilidad (lote, origen, temperatura, registro sanitario), medidor nativo HTML5 `<meter>` de vida útil y productos relacionados.
* **Carrito Interactivo y Checkout Simulado:** Persistencia por usuario en base de datos, sincronización automática al iniciar sesión, cálculo de envío refrigerado gratis y descuento automático de inventario al confirmar pedidos.

### Módulo Administrativo (Gestión Interna)
* **Dashboard Organizacional (`admin.html`):** KPIs en tiempo real y gráfica analítica en `<canvas>` de unidades por categoría.
* **CRUD Completo de Inventario:** Crear, leer, actualizar y eliminar productos perecederos (imagen, precio, stock, stock mínimo, fecha de caducidad, lote, temperatura y descripción) + controles rápidos `+/-` de stock.
* **Centro de Alertas Automáticas:** Notificación visual de **stock mínimo/agotado** (con reposición rápida `+10`) y **control de fechas de caducidad**.
* **Revisión de Pedidos:** Listado completo y actualización del estado de entrega en tiempo real.

## Despliegue en la Nube (Activo)

* **Tienda Virtual (Producción):** https://aurafresca-perecederos.onrender.com
* **Panel Administrativo:** https://aurafresca-perecederos.onrender.com/admin.html
* **API Health Check (JSON):** https://aurafresca-perecederos.onrender.com/api/health
* **Repositorio:** https://github.com/Castacod/aurafresca-taller2
* **Infraestructura:** Render (Web Service Node.js) + MongoDB Atlas (Clúster gratuito M0)

## Inicio Rápido Local

```bash
# 1. Instalar dependencias
npm install

# 2. (Opcional) Configurar variables de entorno en .env (ver .env.example)
# Si MONGODB_URI está vacía, el DAO usa automáticamente database/local-data.json

# 3. Iniciar servidor
npm start

# 4. Ejecutar pruebas automatizadas de la API
npm test
```

Abrir en el navegador: `http://localhost:3000`

## Credenciales de Prueba

* **Administrador:** `admin@aurafresca.co` / `Admin2026*`
* **Cliente:** `cliente@aurafresca.co` / `Cliente2026*`

## Documentación Entregable

* [Manual del Programador (Técnico)](docs/MANUAL_PROGRAMADOR.md)
* [Manual de Usuario (Operativo)](docs/MANUAL_USUARIO.md)
* [Guía de Despliegue en la Nube (Render + MongoDB Atlas)](docs/GUIA_DESPLIEGUE.md)
* [Guía de Preparación para la Sustentación Individual](docs/GUIA_SUSTENTACION.md)
