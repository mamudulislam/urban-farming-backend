const jwt = require("jsonwebtoken");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const JWT_ALGORITHM = "HS256";
const JWT_ISSUER = "urban-farming-platform";
const JWT_AUDIENCE = "urban-farming-api";

let io;

const verifySocketToken = (token) => {
  return jwt.verify(token, process.env.JWT_SECRET, {
    algorithms: [JWT_ALGORITHM],
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE
  });
};

exports.init = (server) => {
  const { Server } = require("socket.io");
  
  const allowedOrigins = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(",")
    : ["http://localhost:3000"];

  io = new Server(server, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
      methods: ["GET", "POST"],
    },
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  io.use(async (socket, next) => {
    const token = socket.handshake.auth.token;
    
    if (!token) {
      return next(new Error("Authentication required"));
    }

    try {
      const decoded = verifySocketToken(token);
      
      const user = await prisma.user.findUnique({
        where: { id: decoded.id },
        select: { id: true, role: true, status: true }
      });
      
      if (!user || user.status !== "ACTIVE") {
        return next(new Error("Account not active"));
      }
      
      socket.user = decoded;
      socket.user.dbId = user.id;
      next();
    } catch (err) {
      return next(new Error("Invalid token"));
    }
  });

  io.on("connection", (socket) => {
    console.log(`User connected: ${socket.user.id} (${socket.user.role})`);
    
    socket.join(`user:${socket.user.id}`);

    if (socket.user.role === "VENDOR") {
      socket.join("vendors");
    } else if (socket.user.role === "ADMIN") {
      socket.join("admins");
    }

    socket.on("plant:update", async (data) => {
      try {
        if (!data.plantId || !data.status) {
          socket.emit("error", { message: "Invalid plant update data" });
          return;
        }

        const plant = await prisma.plant.findUnique({
          where: { id: data.plantId }
        });

        if (!plant || plant.userId !== socket.user.dbId) {
          socket.emit("error", { message: "Plant not found or unauthorized" });
          return;
        }

        socket.emit("plant:updated", {
          plantId: data.plantId,
          status: data.status,
          health: data.health,
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        console.error("Socket plant update error:", error);
        socket.emit("error", { message: "Failed to update plant" });
      }
    });

    socket.on("plant:create", async (data) => {
      if (!data.plantId) {
        socket.emit("error", { message: "Invalid plant data" });
        return;
      }
      
      socket.emit("plant:created", {
        plantId: data.plantId,
        timestamp: new Date().toISOString(),
      });
    });

    socket.on("order:status", async (data) => {
      if (socket.user.role !== "ADMIN" && socket.user.role !== "VENDOR") {
        socket.emit("error", { message: "Unauthorized" });
        return;
      }

      if (!data.orderId || !data.status) {
        socket.emit("error", { message: "Invalid order status data" });
        return;
      }

      try {
        const order = await prisma.order.findUnique({
          where: { id: data.orderId },
          include: { produce: true }
        });

        if (!order) {
          socket.emit("error", { message: "Order not found" });
          return;
        }

        let authorized = false;
        
        if (socket.user.role === "ADMIN") {
          authorized = true;
        } else if (socket.user.role === "VENDOR") {
          const vendorProfile = await prisma.vendorProfile.findUnique({
            where: { userId: socket.user.dbId }
          });
          
          if (vendorProfile && order.produce.vendorId === vendorProfile.id) {
            authorized = true;
          }
        }

        if (!authorized) {
          socket.emit("error", { message: "Unauthorized to update this order" });
          return;
        }

        io.to(`user:${order.userId}`).emit("order:updated", {
          orderId: data.orderId,
          status: data.status,
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        console.error("Socket order status error:", error);
        socket.emit("error", { message: "Failed to update order status" });
      }
    });

    socket.on("disconnect", (reason) => {
      console.log(`User disconnected: ${socket.user.id}, reason: ${reason}`);
    });

    socket.on("error", (error) => {
      console.error("Socket error:", error);
    });
  });

  return io;
};

exports.getIO = () => {
  if (!io) {
    throw new Error("Socket.io not initialized");
  }
  return io;
};

exports.emitToUser = (userId, event, data) => {
  if (io) {
    io.to(`user:${userId}`).emit(event, data);
  }
};

exports.emitToAll = (event, data) => {
  if (io) {
    io.emit(event, data);
  }
};

exports.emitToVendors = (event, data) => {
  if (io) {
    io.to("vendors").emit(event, data);
  }
};

exports.emitToAdmins = (event, data) => {
  if (io) {
    io.to("admins").emit(event, data);
  }
};
