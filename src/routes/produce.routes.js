const router = require("express").Router();
const { z } = require("zod");
const rateLimit = require("express-rate-limit");
const xss = require("xss");
const authMiddleware = require("../middleware/auth");
const roleMiddleware = require("../middleware/role");
const { apiResponse, apiError, paginatedResponse } = require("../middleware/response");
const prisma = require("../config/db");

const destructiveActionLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 10,
  message: { success: false, message: "Too many requests, please try again later." },
});

const sanitizeInput = (data) => ({
  ...data,
  name: data.name ? xss(data.name) : undefined,
  description: data.description ? xss(data.description) : undefined,
  category: data.category ? xss(data.category) : undefined,
});

const produceSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  price: z.number().positive().max(100000),
  category: z.string().min(1).max(50),
  availableQuantity: z.number().int().min(0).max(10000),
  imageUrl: z.string().url().optional().or(z.literal("")),
});

const updateProduceSchema = produceSchema.partial();

const validate = (schema) => (req, res, next) => {
  try {
    schema.parse(req.body);
    next();
  } catch (error) {
    return apiError(res, "Validation failed", 400, error.errors);
  }
};

const MAX_LIMIT = 100;

router.get("/", async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(req.query.limit) || 10));
    const skip = (page - 1) * limit;
    const category = req.query.category;

    const where = category ? { category, certificationStatus: "APPROVED" } : { certificationStatus: "APPROVED" };

    const [produce, total] = await prisma.$transaction([
      prisma.produce.findMany({
        where,
        skip,
        take: limit,
      }),
      prisma.produce.count({ where }),
    ]);

    return paginatedResponse(res, produce, page, limit, total);
  } catch (error) {
    console.error("Get produce error:", error);
    return apiError(res, "An error occurred while fetching produce", 500);
  }
});

router.get("/:id", async (req, res) => {
  try {
    const produce = await prisma.produce.findUnique({
      where: { id: req.params.id },
      include: { vendor: true },
    });
    if (!produce) {
      return apiError(res, "Produce not found", 404);
    }
    return apiResponse(res, produce);
  } catch (error) {
    console.error("Get produce error:", error);
    return apiError(res, "An error occurred while fetching the produce", 500);
  }
});

router.post(
  "/",
  authMiddleware,
  roleMiddleware(["VENDOR"]),
  validate(produceSchema),
  async (req, res) => {
    try {
      const sanitized = sanitizeInput(req.body);
      const vendorProfile = await prisma.vendorProfile.findUnique({
        where: { userId: req.user.id },
      });
      if (!vendorProfile) {
        return apiError(res, "Vendor profile not found. Please create a vendor profile first.", 404);
      }

      const { name, description, price, category, availableQuantity, imageUrl } = sanitized;
      const produce = await prisma.produce.create({
        data: {
          vendorId: vendorProfile.id,
          name,
          description,
          price,
          category,
          availableQuantity,
          imageUrl: imageUrl || null,
        },
      });
      return apiResponse(res, produce, "Produce added", 201);
    } catch (error) {
      console.error("Create produce error:", error);
      return apiError(res, "An error occurred while creating produce", 500);
    }
  }
);

router.put(
  "/:id",
  destructiveActionLimiter,
  authMiddleware,
  roleMiddleware(["VENDOR"]),
  validate(updateProduceSchema),
  async (req, res) => {
    try {
      const vendorProfile = await prisma.vendorProfile.findUnique({
        where: { userId: req.user.id },
      });
      if (!vendorProfile) {
        return apiError(res, "Vendor profile not found", 404);
      }

      const produce = await prisma.produce.findUnique({
        where: { id: req.params.id },
      });

      if (!produce || produce.vendorId !== vendorProfile.id) {
        return apiError(res, "Unauthorized - you can only update your own produce", 403);
      }

      const sanitized = sanitizeInput(req.body);
      const { name, description, price, category, availableQuantity, imageUrl } = sanitized;
      const updated = await prisma.produce.update({
        where: { id: req.params.id },
        data: {
          ...(name && { name }),
          ...(description !== undefined && { description }),
          ...(price !== undefined && { price }),
          ...(category && { category }),
          ...(availableQuantity !== undefined && { availableQuantity }),
          ...(imageUrl !== undefined && { imageUrl: imageUrl || null }),
        },
      });
      return apiResponse(res, updated, "Produce updated");
    } catch (error) {
      console.error("Update produce error:", error);
      return apiError(res, "An error occurred while updating produce", 500);
    }
  }
);

router.delete(
  "/:id",
  destructiveActionLimiter,
  authMiddleware,
  roleMiddleware(["VENDOR"]),
  async (req, res) => {
    try {
      const vendorProfile = await prisma.vendorProfile.findUnique({
        where: { userId: req.user.id },
      });
      if (!vendorProfile) {
        return apiError(res, "Vendor profile not found", 404);
      }

      const produce = await prisma.produce.findUnique({
        where: { id: req.params.id },
      });

      if (!produce || produce.vendorId !== vendorProfile.id) {
        return apiError(res, "Unauthorized - you can only delete your own produce", 403);
      }

      await prisma.produce.delete({ where: { id: req.params.id } });
      return apiResponse(res, null, "Produce deleted");
    } catch (error) {
      console.error("Delete produce error:", error);
      return apiError(res, "An error occurred while deleting produce", 500);
    }
  }
);

module.exports = router;