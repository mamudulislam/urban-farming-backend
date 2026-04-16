const router = require("express").Router();
const { z } = require("zod");
const authMiddleware = require("../middleware/auth");
const roleMiddleware = require("../middleware/role");
const rateLimit = require("express-rate-limit");
const { apiResponse, apiError, paginatedResponse } = require("../middleware/response");
const prisma = require("../config/db");

let socketIO;
try {
  socketIO = require("../config/socket").getIO();
} catch (e) {
  socketIO = null;
}

const VALID_STATUS_TRANSITIONS = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: []
};

const orderLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many order requests, please try again later." },
});

const orderStatusLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many status update attempts" },
});

const createOrderSchema = z.object({
  produceId: z.string().min(1),
  quantity: z.number().int().positive().max(10000),
});

const updateStatusSchema = z.object({
  status: z.enum(["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"]),
});

const validate = (schema) => (req, res, next) => {
  try {
    schema.parse(req.body);
    next();
  } catch (error) {
    return apiError(res, "Validation failed", 400, error.errors);
  }
};

router.post("/", authMiddleware, orderLimiter, validate(createOrderSchema), async (req, res) => {
  try {
    const { produceId, quantity } = req.body;

    const result = await prisma.$transaction(async (tx) => {
      const produce = await tx.produce.findUnique({
        where: { id: produceId },
        include: { vendor: true },
      });

      if (!produce) {
        throw { type: "NOT_FOUND", message: "Produce not found" };
      }

      if (produce.availableQuantity < quantity) {
        throw { type: "INSUFFICIENT", message: "Insufficient quantity available" };
      }

      const totalPrice = produce.price * quantity;

      const order = await tx.order.create({
        data: {
          userId: req.user.id,
          produceId,
          vendorId: produce.vendorId,
          quantity,
          totalPrice,
        },
      });

      await tx.produce.update({
        where: { id: produceId },
        data: { availableQuantity: { decrement: quantity } },
      });

      return order;
    });

    return apiResponse(res, result, "Order placed", 201);
  } catch (error) {
    console.error("Create order error:", error);
    if (error.type === "NOT_FOUND" || error.type === "INSUFFICIENT") {
      return apiError(res, error.message, 400);
    }
    return apiError(res, "An error occurred while placing your order", 500);
  }
});

const MAX_LIMIT = 100;

router.get("/my-orders", authMiddleware, async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(req.query.limit) || 10));
    const skip = (page - 1) * limit;

    const [orders, total] = await prisma.$transaction([
      prisma.order.findMany({
        where: { userId: req.user.id },
        include: { produce: true },
        orderBy: { orderDate: "desc" },
        skip,
        take: limit,
      }),
      prisma.order.count({ where: { userId: req.user.id } }),
    ]);

    return paginatedResponse(res, orders, page, limit, total);
  } catch (error) {
    console.error("Get my orders error:", error);
    return apiError(res, "An error occurred while fetching your orders", 500);
  }
});

router.get("/", authMiddleware, roleMiddleware(["ADMIN"]), async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(req.query.limit) || 10));
    const skip = (page - 1) * limit;

    const [orders, total] = await prisma.$transaction([
      prisma.order.findMany({
        include: { produce: true, user: true },
        orderBy: { orderDate: "desc" },
        skip,
        take: limit,
      }),
      prisma.order.count(),
    ]);

    return paginatedResponse(res, orders, page, limit, total);
  } catch (error) {
    console.error("Get orders error:", error);
    return apiError(res, "An error occurred while fetching orders", 500);
  }
});

router.put("/:id/status", authMiddleware, orderStatusLimiter, validate(updateStatusSchema), async (req, res) => {
  try {
    const { status: newStatus } = req.body;

    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
      include: { produce: true },
    });

    if (!order) {
      return apiError(res, "Order not found", 404);
    }

    if (req.user.role !== "ADMIN") {
      const vendorProfile = await prisma.vendorProfile.findUnique({
        where: { userId: req.user.id },
      });

      if (!vendorProfile) {
        return apiError(res, "Vendor profile not found", 403);
      }

      const produce = await prisma.produce.findUnique({
        where: { id: order.produceId }
      });

      if (!produce || produce.vendorId !== vendorProfile.id) {
        return apiError(res, "Unauthorized - you can only update orders for your produce", 403);
      }

      const validTransitions = VALID_STATUS_TRANSITIONS[order.status];
      if (!validTransitions || !validTransitions.includes(newStatus)) {
        return apiError(
          res,
          `Invalid status transition from ${order.status} to ${newStatus}`,
          400
        );
      }
    }

    const updatedOrder = await prisma.order.update({
      where: { id: req.params.id },
      data: { status: newStatus },
    });

    if (socketIO) {
      socketIO.to(`user:${order.userId}`).emit("order:statusChanged", {
        orderId: updatedOrder.id,
        status: updatedOrder.status,
        timestamp: new Date().toISOString(),
      });
    }

    return apiResponse(res, updatedOrder, "Order status updated");
  } catch (error) {
    console.error("Update order status error:", error);
    return apiError(res, "An error occurred while updating order status", 500);
  }
});

module.exports = router;