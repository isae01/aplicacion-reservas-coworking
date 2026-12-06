import { Router } from "express";

import {
  usersList,
  updateUserRole,
  reports,
} from "../controllers/admin.controller.js";

import {
  authenticateToken,
  authorizeRoles,
} from "../middlewares/auth.middleware.js";

const router = Router();

// Todas las rutas requieren ser administrador.
router.use(authenticateToken, authorizeRoles("ADMIN"));

// Usuarios.
router.get("/users", usersList);
router.patch("/users/:id/role", updateUserRole);

// Reportes.
router.get("/reports", reports);

export default router;
