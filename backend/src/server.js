import "dotenv/config";
import app from "./app.js";

// Validación de seguridad antes de arrancar el servidor
if (!process.env.JWT_SECRET) {
  throw new Error("Falta configurar JWT_SECRET en el archivo .env.");
}

// Asignamos el puerto del entorno de despliegue o usamos el 3000 por defecto para desarrollo
const PORT = process.env.PORT || 3000;

// Ponemos la aplicación a escuchar las peticiones HTTP entrantes
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
