import express from "express";
import cors from "cors";
import path from "node:path";
import multer from "multer";

import authRoutes from "./routes/auth.routes.js";
import spaceRoutes from "./routes/space.routes.js";
import healthRoutes from "./routes/health.routes.js";
import bookingRoutes from "./routes/booking.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import amenityRoutes from "./routes/amenity.routes.js";

// Instanciamos el servidor Express
const app = express();

// Configuración de CORS para permitir peticiones seguras desde el cliente
app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173", // URL de desarrollo o producción del frontend
  }),
);

// Middleware para transformar automáticamente los cuerpos de las peticiones en JSON
app.use(express.json());

// Servimos de manera pública la carpeta "uploads" para acceder a las imágenes desde una URL
app.use("/uploads", express.static(path.resolve("uploads")));

// Ruta raíz base para chequear el estatus del servidor
app.get("/", (req, res) => {
  res.json({ message: "Coworking API running" });
});

// Enrutadores principales de la aplicación divididos por módulos
app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/spaces", spaceRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/amenities", amenityRoutes);

// --- MIDDLEWARE CENTRALIZADO DE CONTROL DE ERRORES ---
app.use((error, req, res, next) => {
  // Captura fallos nativos de Multer (ej: límite de tamaño de 5MB o exceso de archivos)
  if (error instanceof multer.MulterError) {
    return res.status(400).json({
      message: "Error al subir las imágenes: " + error.message,
    });
  }

  // Captura el error personalizado que disparamos en el archivo de filtro de Multer
  if (error.message === "Solo se permiten imágenes JPG, PNG o WEBP.") {
    return res.status(400).json({ message: error.message });
  }

  // Imprime en la consola cualquier error inesperado del sistema para su depuración
  console.error("Error no controlado:", error);

  // Respuesta comodín de seguridad para no exponer detalles técnicos al cliente final
  return res.status(500).json({
    message: "Error interno del servidor.",
  });
});

export default app;
