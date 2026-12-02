# Optibus León — Frontend Georreferenciado (SIT)

Aplicación web frontend construida con **React + Vite + Leaflet + Leaflet-Geoman**, conectada a la API REST de **Optibus León, Gto** (`https://api-optibus.onrender.com`).

## Requisitos previos

- Node.js v18+ y npm

## Instalación y ejecución local

1. Instala las dependencias:
   ```bash
   npm install
   ```
2. Copia el archivo de variables de entorno:
   ```bash
   cp .env.example .env
   ```
   (Por defecto apunta a `https://api-optibus.onrender.com`).
3. Inicia el servidor de desarrollo:
   ```bash
   npm run dev
   ```
4. Abre `http://localhost:5173` en tu navegador.

## Despliegue (Vercel / Netlify)

- **Build command:** `npm run build`
- **Output directory:** `dist`
- **Variable de entorno:** `VITE_API_URL=https://api-optibus.onrender.com`
- Incluye `vercel.json` para el enrutamiento SPA.

## Funcionalidades principales

- **Autenticación y rutas protegidas (`/login`)**: Inicio de sesión y registro contra `/api/usuarios`. Sin iniciar sesión no se puede acceder a las vistas internas.
- **Mapa interactivo y tabla en tiempo real (`/mapa`)**:
  - Consume GeoJSON de estaciones, puntos de interés y reportes, además de líneas y zonas.
  - Clic en el mapa para registrar una nueva estación (`GeoJSON Point [longitud, latitud]`).
  - Clic en el popup de cualquier estación para **editar** o **eliminar** directamente ahí mismo en MongoDB.
  - Búsqueda y filtros (`?search=&type=&estado=`) resueltos en el backend y reflejados en mapa y tabla.
  - Tabla en tiempo real sin mostrar IDs, resolviendo las zonas por nombre.
  - Trazo de zonas poligonales (`GeoJSON Polygon`) con **Leaflet-Geoman**, guardadas en `/api/zonas` y persistentes al recargar.
- **Gestión de entidades (`/gestion`)**: 3 CRUD completos para **Líneas**, **Puntos de Interés** y **Reportes** con relaciones por referencia mostradas por nombre.
