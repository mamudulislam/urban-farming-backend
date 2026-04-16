const router = require("express").Router();
const { z } = require("zod");
const authMiddleware = require("../middleware/auth");
const roleMiddleware = require("../middleware/role");
const { apiResponse, apiError } = require("../middleware/response");
const prisma = require("../config/db");

const vendorProfileSchema = z.object({
  farmName: z.string().min(1).max(200),
  farmLocation: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
});

const updateVendorProfileSchema = vendorProfileSchema.partial();

const validate = (schema) => (req, res, next) => {
  try {
    schema.parse(req.body);
    next();
  } catch (error) {
    return apiError(res, "Validation failed", 400, error.errors);
  }
};

router.post(
  "/profile",
  authMiddleware,
  roleMiddleware(["VENDOR"]),
  validate(vendorProfileSchema),
  async (req, res) => {
    try {
      const existingProfile = await prisma.vendorProfile.findUnique({
        where: { userId: req.user.id },
      });
      if (existingProfile) {
        return apiError(res, "Vendor profile already exists. Use PUT to update.", 400);
      }

      const { farmName, farmLocation, description } = req.body;
      const vendorProfile = await prisma.vendorProfile.create({
        data: {
          userId: req.user.id,
          farmName,
          farmLocation,
          description,
        },
      });
      return apiResponse(res, vendorProfile, "Vendor profile created", 201);
    } catch (error) {
      console.error("Create vendor profile error:", error);
      return apiError(res, "An error occurred while creating vendor profile", 500);
    }
  }
);

router.get(
  "/profile",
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
      return apiResponse(res, vendorProfile);
    } catch (error) {
      console.error("Get vendor profile error:", error);
      return apiError(res, "An error occurred while fetching vendor profile", 500);
    }
  }
);

router.put(
  "/profile",
  authMiddleware,
  roleMiddleware(["VENDOR"]),
  validate(updateVendorProfileSchema),
  async (req, res) => {
    try {
      const vendorProfile = await prisma.vendorProfile.findUnique({
        where: { userId: req.user.id },
      });
      if (!vendorProfile) {
        return apiError(res, "Vendor profile not found. Create one first.", 404);
      }

      const { farmName, farmLocation, description } = req.body;
      const updated = await prisma.vendorProfile.update({
        where: { userId: req.user.id },
        data: {
          ...(farmName && { farmName }),
          ...(farmLocation && { farmLocation }),
          ...(description !== undefined && { description }),
        },
      });
      return apiResponse(res, updated, "Vendor profile updated");
    } catch (error) {
      console.error("Update vendor profile error:", error);
      return apiError(res, "An error occurred while updating vendor profile", 500);
    }
  }
);

module.exports = router;