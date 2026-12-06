import { Router } from "express";

import {
  postBooking,
  myBookings,
  cancelBooking,
  confirmAdminBooking,
  adminDashboard,
  adminBookingHistory,
} from "../controllers/booking.controller.js";

import {
  authenticateToken,
  authorizeRoles,
} from "../middlewares/auth.middleware.js";

const router = Router();

// Crear reserva, solo usuarios autenticados
router.post("/", authenticateToken, postBooking);

// Consultar reservas personales
router.get("/my", authenticateToken, myBookings);

// Cancelar una reserva propia
router.patch("/:id/cancel", authenticateToken, cancelBooking);

// Historial general de reservas: solo ADMIN
router.get(
  "/admin/history",
  authenticateToken,
  authorizeRoles("ADMIN"),
  adminBookingHistory,
);

// Dashboard, Solo Admin
router.get(
  "/admin/dashboard",
  authenticateToken,
  authorizeRoles("ADMIN"),
  adminDashboard,
);

// Confirmar reservas: solo ADMIN.
router.patch(
  "/:id/confirm",
  authenticateToken,
  authorizeRoles("ADMIN"),
  confirmAdminBooking,
);

export default router;
