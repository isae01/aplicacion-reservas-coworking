# Aplicación de reservas de espacios de coworking

## Descripción

Aplicación web para gestionar reservas de espacios de coworking. Permite a los clientes consultar espacios, verificar disponibilidad y realizar reservas. También cuenta con un panel administrativo para gestionar espacios, usuarios y reservas.

## Tecnologías utilizadas

**Frontend**
- React
- JavaScript
- Vite

**Backend**
- Node.js
- Express
- Prisma ORM
- PostgreSQL
- JWT

## Funcionalidades principales

- Registro e inicio de sesión.
- Autenticación y autorización mediante roles CLIENT y ADMIN.
- Catálogo y búsqueda de espacios.
- Filtros de búsqueda.
- Reservas por hora y por día.
- Consulta e historial de reservas.
- Cancelación de reservas.
- Gestión administrativa de espacios y usuarios.
- Control de disponibilidad y reservas concurrentes.
- Cálculo dinámico de tarifas.

## Estructura del proyecto

- `frontend/`: aplicación de React.
- `backend/`: API desarrollada con Node.js y Express.
- `backend/prisma/`: esquema y migraciones de la base de datos.
- `backend/scripts/`: scripts de prueba.

## Instalación y ejecución

### 1. Clonar el repositorio

```bash
git clone URL_DEL_REPOSITORIO
cd aplicacion-reservas-coworking
```

### 2. Backend

```bash
cd backend
npm install
```

Configurar las variables de entorno utilizando como referencia `.env.example`.

Ejecutar las migraciones y generar Prisma Client según la configuración del proyecto.

Después iniciar el servidor con el comando definido en `package.json`.

### 3. Frontend

En otra terminal:

```bash
cd frontend
npm install
npm run dev
```

## Prueba de concurrencia

Desde la carpeta `backend`, ejecutar:

```bash
node scripts/test-concurrency.js
```

Esta prueba envía dos solicitudes simultáneas para reservar el mismo espacio y horario, verificando que el sistema acepte una operación y rechace la otra cuando existe conflicto.

## Video explicativo
https://drive.google.com/file/d/1jvcLWY4tttMSCEkGhN4sjaS41zmjWRLD/view?usp=drive_link
