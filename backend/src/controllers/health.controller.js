import { checkDatabase } from "../services/health.service.js";

export const getHealth = async (req, res) => {
  try {
    const result = await checkDatabase();

    res.status(200).json(result);
  } catch (error) {
    console.error(error);

    res.status(500).json({
      status: "error",
      database: "disconnected",
    });
  }
};
