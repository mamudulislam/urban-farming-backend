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
  location: data.location ? xss(data.location) : undefined,
  size: data.size ? xss(data.size) : undefined,
  description: data.description ? xss(data.description) : undefined,
  amenities: data.amenities ? xss(data.amenities) : undefined,
});

const rentalSpaceSchema = z.object({
  location: z.string().min(1).max(200),
  size: z.string().min(1).max(50),
  sizeInSqFt: z.number().int().positive().max(100000),
  price: z.number().positive().max(1000000),
  description: z.string().max(500).optional(),
  amenities: z.string().max(500).optional(),
});

const updateRentalSpaceSchema = rentalSpaceSchema.partial();

const bookingSchema = z.object({
  rentalSpaceId: z.string().min(1),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
});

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
    const location = req.query.location;

    const where = location
      ? { availability: true, location: { contains: location, mode: "insensitive" } }
      : { availability: true };

    const [rentalSpaces, total] = await prisma.$transaction([
      prisma.rentalSpace.findMany({
        where,
        skip,
        take: limit,
      }),
      prisma.rentalSpace.count({ where }),
    ]);

    return paginatedResponse(res, rentalSpaces, page, limit, total);
  } catch (error) {
    console.error("Get rental spaces error:", error);
    return apiError(res, "An error occurred while fetching rental spaces", 500);
  }
});

router.get("/:id", async (req, res) => {
  try {
    const rentalSpace = await prisma.rentalSpace.findUnique({
      where: { id: req.params.id },
    });
    if (!rentalSpace) {
      return apiError(res, "Rental space not found", 404);
    }
    return apiResponse(res, rentalSpace);
  } catch (error) {
    console.error("Get rental space error:", error);
    return apiError(res, "An error occurred while fetching the rental space", 500);
  }
});

router.post(
  "/",
  authMiddleware,
  roleMiddleware(["VENDOR"]),
  validate(rentalSpaceSchema),
  async (req, res) => {
    try {
      const vendorProfile = await prisma.vendorProfile.findUnique({
        where: { userId: req.user.id },
      });
      if (!vendorProfile) {
        return apiError(res, "Vendor profile not found. Please create a vendor profile first.", 404);
      }

      const { location, size, sizeInSqFt, price, description, amenities } = req.body;
      const rentalSpace = await prisma.rentalSpace.create({
        data: {
          vendorId: vendorProfile.id,
          location,
          size,
          sizeInSqFt,
          price,
          description,
          amenities,
        },
      });
      return apiResponse(res, rentalSpace, "Rental space created", 201);
    } catch (error) {
      console.error("Create rental space error:", error);
      return apiError(res, "An error occurred while creating rental space", 500);
    }
  }
);

router.put(
  "/:id",
  destructiveActionLimiter,
  authMiddleware,
  roleMiddleware(["VENDOR"]),
  validate(updateRentalSpaceSchema),
  async (req, res) => {
    try {
      const vendorProfile = await prisma.vendorProfile.findUnique({
        where: { userId: req.user.id },
      });
      if (!vendorProfile) {
        return apiError(res, "Vendor profile not found", 404);
      }

      const rentalSpace = await prisma.rentalSpace.findUnique({
        where: { id: req.params.id },
      });

      if (!rentalSpace || rentalSpace.vendorId !== vendorProfile.id) {
        return apiError(res, "Unauthorized - you can only update your own rental spaces", 403);
      }

      const { location, size, sizeInSqFt, price, availability, description, amenities } = req.body;
      const updated = await prisma.rentalSpace.update({
        where: { id: req.params.id },
        data: {
          ...(location && { location }),
          ...(size && { size }),
          ...(sizeInSqFt !== undefined && { sizeInSqFt }),
          ...(price !== undefined && { price }),
          ...(availability !== undefined && { availability }),
          ...(description !== undefined && { description }),
          ...(amenities !== undefined && { amenities }),
        },
      });
      return apiResponse(res, updated, "Rental space updated");
    } catch (error) {
      console.error("Update rental space error:", error);
      return apiError(res, "An error occurred while updating rental space", 500);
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

      const rentalSpace = await prisma.rentalSpace.findUnique({
        where: { id: req.params.id },
      });

      if (!rentalSpace || rentalSpace.vendorId !== vendorProfile.id) {
        return apiError(res, "Unauthorized - you can only delete your own rental spaces", 403);
      }

      await prisma.rentalSpace.delete({ where: { id: req.params.id } });
      return apiResponse(res, null, "Rental space deleted");
    } catch (error) {
      console.error("Delete rental space error:", error);
      return apiError(res, "An error occurred while deleting rental space", 500);
    }
  }
);

router.post(
  "/book",
  authMiddleware,
  validate(bookingSchema),
  async (req, res) => {
    try {
      const { rentalSpaceId, startDate, endDate } = req.body;

      const start = new Date(startDate);
      const end = new Date(endDate);

      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return apiError(res, "Invalid date format", 400);
      }

      if (end <= start) {
        return apiError(res, "End date must be after start date", 400);
      }

      if (start < new Date()) {
        return apiError(res, "Start date cannot be in the past", 400);
      }

      const result = await prisma.$transaction(async (tx) => {
        const rentalSpace = await tx.rentalSpace.findUnique({
          where: { id: rentalSpaceId },
        });

        if (!rentalSpace) {
          throw { type: "NOT_FOUND", message: "Rental space not found" };
        }

        if (!rentalSpace.availability) {
          throw { type: "UNAVAILABLE", message: "Rental space is not available" };
        }

        const conflictingRental = await tx.rental.findFirst({
          where: {
            rentalSpaceId,
            status: { in: ["PENDING", "CONFIRMED"] },
            AND: [
              { startDate: { lte: end } },
              { endDate: { gte: start } }
            ]
          }
        });

        if (conflictingRental) {
          throw { type: "CONFLICT", message: "Space already booked for these dates" };
        }

        const days = Math.ceil((end - start) / (1000 * 60 * 60 * 24));
        const totalPrice = days * rentalSpace.price;

        const rental = await tx.rental.create({
          data: {
            userId: req.user.id,
            rentalSpaceId,
            startDate: start,
            endDate: end,
            totalPrice,
          },
        });

        return rental;
      });

      return apiResponse(res, result, "Rental booked", 201);
    } catch (error) {
      console.error("Book rental error:", error);
      if (error.type) {
        return apiError(res, error.message, error.type === "NOT_FOUND" ? 404 : 400);
      }
      return apiError(res, "An error occurred while booking rental", 500);
    }
  }
);

router.get(
  "/my-rentals",
  authMiddleware,
  async (req, res) => {
    try {
      const rentals = await prisma.rental.findMany({
        where: { userId: req.user.id },
        include: { rentalSpace: true },
      });
      return apiResponse(res, rentals);
    } catch (error) {
      console.error("Get my rentals error:", error);
      return apiError(res, "An error occurred while fetching your rentals", 500);
    }
  }
);

module.exports = router;