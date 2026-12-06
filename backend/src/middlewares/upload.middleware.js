import multer from "multer";
import path from "node:path";
import { mkdirSync } from "node:fs";
import { randomUUID } from "node:crypto";

// Definimos la ruta absoluta donde se guardarán los archivos subidos
const uploadDirectory = path.resolve("uploads");

// Creamos la carpeta de subidas de forma síncrona si no existe (recursive evita errores si faltan carpetas padre)
mkdirSync(uploadDirectory, { recursive: true });

// Configuración del almacenamiento en el disco local
const storage = multer.diskStorage({
  // Indicamos la carpeta de destino para los archivos
  destination: (req, file, callback) => {
    callback(null, uploadDirectory);
  },

  // Renombramos el archivo con un UUID único para evitar conflictos de nombres duplicados
  filename: (req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    callback(null, `${randomUUID()}${extension}`);
  },
});

// Lista de tipos MIME permitidos para la subida
const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

// Filtro de seguridad para validar el tipo de archivo
function fileFilter(req, file, callback) {
  // Si el tipo de archivo no está en la lista permitida, rechazamos la subida con un error
  if (!allowedTypes.includes(file.mimetype)) {
    return callback(new Error("Solo se permiten imágenes JPG, PNG o WEBP."));
  }

  // Si pasa la validación, permitimos continuar
  callback(null, true);
}

export const uploadImages = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 6,
  },
}).fields([
  { name: "cover", maxCount: 1 },
  { name: "images", maxCount: 5 },
]);
