const router = require("express").Router();
const { z } = require("zod");
const rateLimit = require("express-rate-limit");
const xss = require("xss");
const authMiddleware = require("../middleware/auth");
const { apiResponse, apiError } = require("../middleware/response");
const prisma = require("../config/db");

let socketIO;
try {
  socketIO = require("../config/socket").getIO();
} catch (e) {
  socketIO = null;
}

const destructiveActionLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 10,
  message: { success: false, message: "Too many requests, please try again later." },
});

const sanitizeInput = (data) => ({
  ...data,
  name: data.name ? xss(data.name) : undefined,
  variety: data.variety ? xss(data.variety) : undefined,
  notes: data.notes ? xss(data.notes) : undefined,
  status: data.status ? xss(data.status) : undefined,
  health: data.health ? xss(data.health) : undefined,
});

const plantSchema = z.object({
  name: z.string().min(1).max(100),
  variety: z.string().max(100).optional(),
  plantedDate: z.string().datetime().optional(),
  harvestDate: z.string().datetime().optional(),
  notes: z.string().max(1000).optional(),
  imageUrl: z.string().url().optional().or(z.literal("")),
});

const updatePlantSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  variety: z.string().max(100).optional(),
  plantedDate: z.string().datetime().optional(),
  harvestDate: z.string().datetime().optional(),
  notes: z.string().max(1000).optional(),
  imageUrl: z.string().url().optional().or(z.literal("")),
  status: z.enum(["GERMINATING", "GROWING", "MATURE", "HARVESTED"]).optional(),
  health: z.enum(["HEALTHY", "NEEDS_ATTENTION", "SICK", "DEAD"]).optional(),
});

const validate = (schema) => (req, res, next) => {
  try {
    schema.parse(req.body);
    next();
  } catch (error) {
    return apiError(res, "Validation failed", 400, error.errors);
  }
};

router.get("/", authMiddleware, async (req, res) => {
  try {
    const plants = await prisma.plant.findMany({
      where: { userId: req.user.id },
      orderBy: { updatedAt: "desc" },
    });
    return apiResponse(res, plants);
  } catch (error) {
    console.error("Get plants error:", error);
    return apiError(res, "An error occurred while fetching plants", 500);
  }
});

router.get("/:id", authMiddleware, async (req, res) => {
  try {
    const plant = await prisma.plant.findUnique({
      where: { id: req.params.id },
    });
    if (!plant || plant.userId !== req.user.id) {
      return apiError(res, "Plant not found", 404);
    }
    return apiResponse(res, plant);
  } catch (error) {
    console.error("Get plant error:", error);
    return apiError(res, "An error occurred while fetching the plant", 500);
  }
});

router.post("/", authMiddleware, validate(plantSchema), async (req, res) => {
  try {
    const sanitized = sanitizeInput(req.body);
    const { name, variety, plantedDate, harvestDate, notes, imageUrl } = sanitized;
    const plant = await prisma.plant.create({
      data: {
        userId: req.user.id,
        name,
        variety,
        plantedDate: plantedDate ? new Date(plantedDate) : undefined,
        harvestDate: harvestDate ? new Date(harvestDate) : undefined,
        notes,
        imageUrl: imageUrl || null,
      },
    });

    if (socketIO) {
      socketIO.to(`user:${req.user.id}`).emit("plant:created", plant);
    }

    return apiResponse(res, plant, "Plant added", 201);
  } catch (error) {
    console.error("Create plant error:", error);
    return apiError(res, "An error occurred while adding the plant", 500);
  }
});

router.put("/:id", authMiddleware, validate(updatePlantSchema), async (req, res) => {
  try {
    const plant = await prisma.plant.findUnique({
      where: { id: req.params.id },
    });
    if (!plant || plant.userId !== req.user.id) {
      return apiError(res, "Unauthorized - you can only update your own plants", 403);
    }

    const sanitized = sanitizeInput(req.body);
    const { name, variety, status, health, harvestDate, notes, imageUrl } = sanitized;
    const updated = await prisma.plant.update({
      where: { id: req.params.id },
      data: {
        ...(name && { name }),
        ...(variety !== undefined && { variety }),
        ...(status && { status }),
        ...(health && { health }),
        ...(harvestDate !== undefined && { harvestDate: harvestDate ? new Date(harvestDate) : null }),
        ...(notes !== undefined && { notes }),
        ...(imageUrl !== undefined && { imageUrl: imageUrl || null }),
      },
    });

    if (socketIO) {
      socketIO.to(`user:${req.user.id}`).emit("plant:updated", updated);
    }

    return apiResponse(res, updated, "Plant updated");
  } catch (error) {
    console.error("Update plant error:", error);
    return apiError(res, "An error occurred while updating the plant", 500);
  }
});

router.delete("/:id", destructiveActionLimiter, authMiddleware, async (req, res) => {
  try {
    const plant = await prisma.plant.findUnique({
      where: { id: req.params.id },
    });
    if (!plant || plant.userId !== req.user.id) {
      return apiError(res, "Unauthorized - you can only delete your own plants", 403);
    }

    await prisma.plant.delete({ where: { id: req.params.id } });
    return apiResponse(res, null, "Plant deleted");
  } catch (error) {
    console.error("Delete plant error:", error);
    return apiError(res, "An error occurred while deleting the plant", 500);
  }
});

module.exports = router;