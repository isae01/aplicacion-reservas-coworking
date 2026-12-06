import { Router } from "express";

import {
  createAmenity,
  updateAmenity,
  deleteAmenity,
} from "../controllers/amenity.controller.js";

import {
  authenticateToken,
  authorizeRoles,
} from "../middlewares/auth.middleware.js";

const router = Router();

router.use(authenticateToken, authorizeRoles("ADMIN"));

router.post("/", createAmenity);
router.put("/:id", updateAmenity);
router.delete("/:id", deleteAmenity);

export default router;
