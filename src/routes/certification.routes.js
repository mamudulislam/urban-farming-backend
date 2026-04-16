const router = require("express").Router();
const { z } = require("zod");
const xss = require("xss");
const authMiddleware = require("../middleware/auth");
const roleMiddleware = require("../middleware/role");
const { apiResponse, apiError, paginatedResponse } = require("../middleware/response");
const prisma = require("../config/db");

const sanitizeInput = (data) => ({
  ...data,
  certifyingAgency: data.certifyingAgency ? xss(data.certifyingAgency) : undefined,
  certificateNumber: data.certificateNumber ? xss(data.certificateNumber) : undefined,
});

const certificationSchema = z.object({
  certifyingAgency: z.string().min(1).max(200),
  certificationDate: z.string().refine((val) => !isNaN(new Date(val).getTime()), {
    message: "Invalid date format"
  }),
  expiryDate: z.string().refine((val) => !isNaN(new Date(val).getTime())).optional().or(z.literal(null)),
  certificateNumber: z.string().min(1).max(100),
});

const verifyCertificationSchema = z.object({
  status: z.enum(["ACTIVE", "REJECTED", "PENDING"]),
});

const approveVendorSchema = z.object({
  status: z.enum(["APPROVED", "PENDING", "REJECTED"]),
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

router.get(
  "/",
  authMiddleware,
  roleMiddleware(["ADMIN"]),
  async (req, res) => {
    try {
      const page = Math.max(1, parseInt(req.query.page) || 1);
      const limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(req.query.limit) || 10));
      const skip = (page - 1) * limit;
      const status = req.query.status;

      const where = status ? { status } : {};

      const [certifications, total] = await prisma.$transaction([
        prisma.sustainabilityCert.findMany({
          where,
          skip,
          take: limit,
        }),
        prisma.sustainabilityCert.count({ where }),
      ]);

      return paginatedResponse(res, certifications, page, limit, total);
    } catch (error) {
      console.error("Get certifications error:", error);
      return apiError(res, "An error occurred while fetching certifications", 500);
    }
  }
);

router.post(
  "/",
  authMiddleware,
  roleMiddleware(["VENDOR"]),
  validate(certificationSchema),
  async (req, res) => {
    try {
      const vendorProfile = await prisma.vendorProfile.findUnique({
        where: { userId: req.user.id },
      });
      if (!vendorProfile) {
        return apiError(res, "Vendor profile not found. Please create a vendor profile first.", 404);
      }

      const sanitized = sanitizeInput(req.body);
      const { certifyingAgency, certificationDate, expiryDate, certificateNumber } = sanitized;
      
      const cert = await prisma.sustainabilityCert.create({
        data: {
          vendorId: vendorProfile.id,
          certifyingAgency,
          certificationDate: new Date(certificationDate),
          expiryDate: expiryDate ? new Date(expiryDate) : null,
          certificateNumber,
        },
      });
      return apiResponse(res, cert, "Certification submitted", 201);
    } catch (error) {
      console.error("Submit certification error:", error);
      if (error.code === "P2002") {
        return apiError(res, "Certificate number already exists", 400);
      }
      return apiError(res, "An error occurred while submitting certification", 500);
    }
  }
);

router.put(
  "/:id/verify",
  authMiddleware,
  roleMiddleware(["ADMIN"]),
  validate(verifyCertificationSchema),
  async (req, res) => {
    try {
      const { status } = req.body;

      const existingCert = await prisma.sustainabilityCert.findUnique({
        where: { id: req.params.id },
      });

      if (!existingCert) {
        return apiError(res, "Certification not found", 404);
      }

      const cert = await prisma.sustainabilityCert.update({
        where: { id: req.params.id },
        data: { status },
      });

      await prisma.vendorProfile.update({
        where: { id: cert.vendorId },
        data: { certificationStatus: status === "ACTIVE" ? "APPROVED" : "PENDING" },
      });

      return apiResponse(res, cert, "Certification verified");
    } catch (error) {
      console.error("Verify certification error:", error);
      return apiError(res, "An error occurred while verifying certification", 500);
    }
  }
);

router.get(
  "/vendors/pending",
  authMiddleware,
  roleMiddleware(["ADMIN"]),
  async (req, res) => {
    try {
      const vendors = await prisma.vendorProfile.findMany({
        where: { certificationStatus: "PENDING" },
      });
      return apiResponse(res, vendors);
    } catch (error) {
      console.error("Get pending vendors error:", error);
      return apiError(res, "An error occurred while fetching pending vendors", 500);
    }
  }
);

router.put(
  "/vendor/:vendorId/approve",
  authMiddleware,
  roleMiddleware(["ADMIN"]),
  validate(approveVendorSchema),
  async (req, res) => {
    try {
      const { status } = req.body;
      const vendor = await prisma.vendorProfile.update({
        where: { id: req.params.vendorId },
        data: { certificationStatus: status },
      });
      return apiResponse(res, vendor, "Vendor status updated");
    } catch (error) {
      console.error("Approve vendor error:", error);
      return apiError(res, "An error occurred while updating vendor status", 500);
    }
  }
);

module.exports = router;