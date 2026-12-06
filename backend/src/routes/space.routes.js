import { Router } from "express";

import {
  getSpaces,
  getAmenities,
  postSpace,
  putSpace,
  removeSpace,
  getFeaturedSpaces,
  getPendingSpaces,
  reviewSpace,
} from "../controllers/space.controller.js";

import {
  authenticateToken,
  authorizeRoles,
} from "../middlewares/auth.middleware.js";

import { uploadImages } from "../middlewares/upload.middleware.js";

const router = Router();

// Obtener amenidades disponibles.
router.get("/amenities", getAmenities);

// Espacios destacados públicos (solo aprobados).
router.get("/featured", getFeaturedSpaces);

// Bandeja de espacios pendientes: solamente ADMIN.
router.get("/admin/pending", authenticateToken, authorizeRoles("ADMIN"), getPendingSpaces);

// Aprobar o rechazar un espacio: solamente ADMIN.
router.patch("/:id/approval", authenticateToken, authorizeRoles("ADMIN"), reviewSpace);

// Obtener espacios aprobados con filtros.
router.get("/", getSpaces);

// Crear espacio.
// Requiere autenticación, administrador
// y procesamiento de imágenes.
router.post(
  "/",
  authenticateToken,
  authorizeRoles("ADMIN"),
  uploadImages,
  postSpace,
);

// Actualizar espacio y permitir agregar imágenes nuevas.
router.put(
  "/:id",
  authenticateToken,
  authorizeRoles("ADMIN"),
  uploadImages,
  putSpace,
);

// Eliminar espacio.
router.delete("/:id", authenticateToken, authorizeRoles("ADMIN"), removeSpace);

export default router;
