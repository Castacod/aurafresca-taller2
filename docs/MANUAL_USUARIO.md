# Manual de Usuario — AuraFresca (Tienda Virtual de Productos Perecederos)

Este manual describe paso a paso cómo operar la aplicación web **AuraFresca** tanto desde la perspectiva del **Cliente / Comprador** como desde el **Administrador de la Tienda**.

---

## Credenciales de Acceso de Prueba (Activas para Evaluación)

| Perfil | Correo electrónico | Contraseña | Permisos |
| :--- | :--- | :--- | :--- |
| **Cliente** | `cliente@aurafresca.co` | `Cliente2026*` | Comprar, gestionar carrito persistente, finalizar pedidos y ver historial. |
| **Administrador** | `admin@aurafresca.co` | `Admin2026*` | Acceso completo al Dashboard, CRUD de inventario, alertas de stock/caducidad y revisión de pedidos. |

> **Atajo rápido en pantalla:** Dentro de la ventana **"Iniciar sesión"** existen botones de autocompletado (`Usar Cliente` y `Usar Administrador`) para facilitar la demostración durante la evaluación.

---

## Parte 1: Guía Operativa para el Cliente Final

### 1.1 Navegación Inicial y Lectura Semiótica
Al ingresar a la página principal (`/`):
1. En la barra superior puedes alternar entre **Modo Claro Luminoso** y **Modo Oscuro** con el botón circular `◐`.
2. La tarjeta **"Guía Semiótica de Frescura"** explica los indicadores que acompañan a cada producto perecedero:
   * **Verde (`Óptimo · > 7d`):** Producto en máxima frescura.
   * **Ámbar (`Pronto · 4–7d`):** Recomendado para consumo durante la semana.
   * **Naranja (`Urgente · 1–3d`):** Consumo inmediato.
   * **Rojo (`Vencido`):** Bloqueado automáticamente; el sistema impide añadirlo al carrito.
3. Cada tarjeta también muestra la **cadena de frío** (`❄ Refrigerado`, `❆ Congelado`, `☀ Ambiente fresco`), la fecha exacta de vencimiento y una barra medidora nativa de vida útil.

### 1.2 Búsqueda y Filtros Avanzados
1. Selecciona una categoría en las píldoras superiores (**Todas**, **Frutas y Verduras**, **Lácteos y Huevos**, **Panadería Artesanal**, **Carnes y Proteínas**, **Bebidas Frescas**, **Delicatessen**).
2. Usa el campo de búsqueda para filtrar en tiempo real por nombre, SKU, descripción u origen (ejemplo: `salmón`, `burrata`, `Antioquia`).
3. Combina filtros por **Estado de caducidad**, **Cadena de frío**, **Ordenamiento** (por ejemplo *Caducidad más próxima* o *Precio*) y la casilla **Solo disponibles**.
4. Haz clic en **Limpiar** para restablecer todos los filtros.

### 1.3 Vista de Detalle de Producto
1. Haz clic sobre el nombre, la imagen o el botón **Detalle** de cualquier producto.
2. En la ficha individual (`producto.html`) podrás revisar:
   * Fotografía, precio y presentación.
   * Especificaciones técnicas completas: SKU, lote, origen, temperatura de conservación, registro sanitario y tipo de empaque.
   * Selector de cantidad (`−` / `+`) limitado automáticamente al stock real en bodega.
   * Productos relacionados de la misma categoría en la parte inferior.

### 1.4 Registro e Inicio de Sesión (Correo o Google)
1. Haz clic en **Iniciar sesión** en la esquina superior derecha.
2. **Opción A — Correo y contraseña:** Para crear una cuenta nueva, selecciona la pestaña **Crear cuenta**, diligencia nombre, correo, contraseña (mínimo 6 caracteres), teléfono y dirección, y pulsa **Crear cuenta de cliente**.
3. **Opción B — Continuar con Google (verificado):** En cualquiera de las dos pestañas (*Iniciar sesión* o *Crear cuenta*), pulsa el botón oficial **Continuar con Google**. El sistema verifica tu cuenta de Google automáticamente, crea tu perfil si eres nuevo o vincula tu cuenta existente en un clic.
4. Si ya agregaste productos como invitado, al iniciar sesión tu carrito se sincronizará automáticamente con tu cuenta en la nube.

### 1.4.1 Navegación en Teléfonos Móviles
Al abrir AuraFresca desde un celular (`≤ 820 px`), el sistema activa automáticamente una **barra de navegación inferior fija** con acceso directo a *Catálogo*, *Mi Cuenta y Pedidos* y *Panel Admin* (si tienes rol administrador), carril horizontal deslizable para categorías y tablas administrativas con desplazamiento táctil.

### 1.5 Uso del Carrito de Compras y Proceso de Pago Simulado
1. Pulsa **Agregar** en cualquier producto disponible. Se abrirá el panel lateral del carrito.
2. En la parte superior del carrito verás la barra de progreso para obtener **envío refrigerado gratis** (en pedidos desde `$90.000 COP`).
3. Ajusta cantidades con `−` / `+`, elimina ítems individuales con `✕` o vacía el carrito.
4. Haz clic en **Finalizar compra**. (Si no has iniciado sesión, el sistema te abrirá el diálogo de acceso).
5. Completa los datos de entrega (dirección, ciudad, teléfono y notas), elige el **método de pago simulado** (Tarjeta, PSE o Contraentrega) y haz clic en **Confirmar y generar pedido**.
6. El sistema generará el código único de pedido (ej. `AF-20261202-XXXX`), descontará automáticamente el stock del inventario y guardará el comprobante en **Mi Cuenta y Pedidos** (`cuenta.html`).

---

## Parte 2: Guía Operativa para el Rol de Administrador

### 2.1 Acceso al Panel Administrativo
1. Inicia sesión con la cuenta de administrador (`admin@aurafresca.co` / `Admin2026*`).
2. Aparecerá el enlace **Panel Administrativo** en la barra de navegación (o navega directamente a `/admin.html`).

### 2.2 Dashboard Organizacional y Gráfica en Tiempo Real
En la vista superior encontrarás:
* **4 tarjetas KPI:** Productos activos y total de unidades en bodega, valor total del inventario, conteo de alertas de stock mínimo y conteo de alertas de caducidad + ingresos acumulados.
* **Gráfico de barras interactivo ("Unidades por Categoría"):** Permite identificar rápidamente qué líneas perecederas tienen mayor o menor volumen en bodega.

### 2.3 Control de Alertas Automáticas (Stock Mínimo y Caducidad)
En el panel lateral **"Centro de Alertas Automáticas"**:
1. **Pestaña `Stock mínimo`:** Lista automáticamente todos los productos agotados (`stock = 0`) o cuyo stock actual es menor o igual a su `stock_minimo`. Incluye un botón de reposición rápida **`+10`** que actualiza el inventario en un solo clic.
2. **Pestaña `Caducidad`:** Lista los lotes **vencidos**, **críticos (≤ 3 días)** y **próximos a vencer (4–7 días)** ordenados por urgencia, facilitando decisiones de retiro o rotación FEFO (*First Expired, First Out*).

### 2.4 Gestión CRUD del Inventario de Perecederos
En la pestaña **"CRUD de Inventario"**:
* **Crear producto con su fotografía real:** Haz clic en **`+ Nuevo producto`** en la cabecera. Completa nombre, SKU, categoría, precio, stock actual, stock mínimo, fecha de caducidad, cadena de frío, temperatura, lote, origen y descripción. En la sección **Imagen del producto**, puedes:
  1. **Subir una foto real desde tu computador o celular** (clic o arrastrar y soltar `JPG`, `PNG` o `WebP`): el sistema la optimiza automáticamente, muestra la **vista previa en vivo** y la guarda en MongoDB Atlas para que nunca se pierda al reiniciar el servidor.
  2. **Pegar una URL externa** (`https://...`) o elegir una fotografía de referencia.
  Pulsa **Guardar producto** para publicarlo inmediatamente en el catálogo.
* **Ajuste rápido de stock:** Usa los botones `−` y `+` directamente en la columna *Stock / Mínimo* de la tabla para sumar o descontar existencias al instante.
* **Editar producto:** Haz clic en **Editar** para modificar precio, fecha de caducidad, stock mínimo o cualquier especificación técnica.
* **Eliminar producto:** Haz clic en **Eliminar** y confirma la acción para retirar definitivamente el registro de la base de datos.

### 2.5 Revisión y Seguimiento de Pedidos
1. Selecciona la pestaña **"Revisión de Pedidos"**.
2. Visualiza el código de cada pedido, datos del cliente, dirección de entrega, fecha, número de artículos y valor total.
3. Cambia el estado del pedido desde el selector desplegable (`pendiente` → `preparando` → `enviado` → `entregado` o `cancelado`). El cliente verá reflejado el cambio inmediatamente en su historial (`cuenta.html`).
