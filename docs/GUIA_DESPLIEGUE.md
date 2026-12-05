# Guía de Despliegue en la Nube (Render + MongoDB Atlas — Capa Gratuita)

> Recuerda la regla de la guía de Taller II: **el proyecto debe estar desplegado en la nube y los enlaces entregados mínimo 3 días antes de la sustentación.**

Esta aplicación está preconfigurada para desplegarse sin costo usando **MongoDB Atlas (Clúster M0 gratuito de 512 MB)** y **Render (Web Service gratuito)**.

---

## Paso 1: Crear la Base de Datos en MongoDB Atlas (Gratis)

1. Crea una cuenta gratuita en [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Crea un nuevo proyecto llamado `AuraFresca` y selecciona **Build a Database → M0 Free**.
3. Elige la región más cercana (por ejemplo `us-east-1` / Virginia) y crea el clúster.
4. En **Database Access**, crea un usuario de base de datos (ejemplo: `aurafresca_user`) con una contraseña segura (evita caracteres especiales sin codificar o usa solo letras y números).
5. En **Network Access**, haz clic en **Add IP Address → Allow Access from Anywhere (`0.0.0.0/0`)** para que Render pueda conectarse desde cualquier IP dinámica.
6. En **Database → Connect → Drivers (Node.js)**, copia la cadena de conexión:
   ```text
   mongodb+srv://aurafresca_user:<TU_PASSWORD>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```
7. *(Opcional)* Prueba la conexión localmente pegando esa URI en tu archivo `.env` (`MONGODB_URI=...`, `DB_DRIVER=mongodb`) y ejecutando `npm start`. Al arrancar, el servidor creará automáticamente los índices y cargará la semilla de 12 productos perecederos y los 2 usuarios de prueba.

---

## Paso 2: Subir el Proyecto a GitHub

1. Inicializa el repositorio Git en la carpeta del proyecto (si aún no lo está):
   ```bash
   git init
   git add .
   git commit -m "Proyecto final Taller II: AuraFresca MVC + DAO + MongoDB"
   ```
2. Crea un repositorio en GitHub y sube la rama principal:
   ```bash
   git branch -M main
   git remote add origin https://github.com/<tu-usuario>/aurafresca-taller2.git
   git push -u origin main
   ```
> Verifica que el archivo `.env` **no** se suba a GitHub (ya está protegido en `.gitignore`).

---

## Paso 3: Desplegar el Backend + Frontend en Render (Gratis)

1. Inicia sesión en [Render](https://render.com) con tu cuenta de GitHub.
2. Haz clic en **New + → Blueprint** (detectará automáticamente el archivo `render.yaml` del repositorio) o **New + → Web Service** seleccionando tu repositorio.
3. Verifica la configuración:
   * **Runtime:** `Node`
   * **Build Command:** `npm install`
   * **Start Command:** `npm start`
   * **Plan:** `Free`
   * **Health Check Path:** `/api/health`
4. En la sección **Environment Variables**, configura:
   * `NODE_ENV` = `production`
   * `DB_DRIVER` = `mongodb`
   * `MONGODB_DB_NAME` = `aurafresca_db`
   * `JWT_SECRET` = *(generar una clave larga aleatoria)*
   * `MONGODB_URI` = *(pega tu cadena `mongodb+srv://...` de MongoDB Atlas)*
5. Haz clic en **Create Web Service** y espera 1–2 minutos a que finalice el despliegue.

---

## Paso 4: Verificación Post-Despliegue (Checklist de Entrega)

Una vez Render entregue tu URL pública (ejemplo `https://aurafresca-perecederos.onrender.com`), verifica:

- [ ] `GET https://<tu-url>/api/health` responde `200 OK` con `"driver": "mongodb"`.
- [ ] El catálogo principal carga los 12 productos con sus ilustraciones SVG y semiótica de frescura.
- [ ] Puedes iniciar sesión como **Cliente** (`cliente@aurafresca.co` / `Cliente2026*`) y completar un pedido simulado.
- [ ] Puedes iniciar sesión como **Administrador** (`admin@aurafresca.co` / `Admin2026*`), ver las alertas automáticas y crear/editar/eliminar un producto.
- [ ] Agrega la URL pública en la sección 6 del `MANUAL_PROGRAMADOR.md` antes de entregar al docente.
