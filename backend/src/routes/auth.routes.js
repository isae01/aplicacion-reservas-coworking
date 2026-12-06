import { Router } from "express";

import {
  register,
  login,
  profile,
  updateProfile,
} from "../controllers/auth.controller.js";

import { authenticateToken } from "../middlewares/auth.middleware.js";

const router = Router();

// Registro público.
router.post("/register", register);

// Inicio de sesión.
router.post("/login", login);

// Consultar el perfil.
router.get("/me", authenticateToken, profile);

// Actualizar el perfil propio.
router.put("/me", authenticateToken, updateProfile);

export default router;
