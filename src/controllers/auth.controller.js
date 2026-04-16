const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const prisma = require("../config/db");
const { apiResponse, apiError } = require("../middleware/response");

const JWT_ALGORITHM = "HS256";
const JWT_ISSUER = "urban-farming-platform";
const JWT_AUDIENCE = "urban-farming-api";
const REFRESH_TOKEN_FAMILY_SIZE = 3;

const generateAccessToken = (user) => {
  return jwt.sign(
    { id: user.id, role: user.role },
    process.env.JWT_SECRET,
    { 
      expiresIn: "1h",
      algorithm: JWT_ALGORITHM,
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE
    }
  );
};

const generateRefreshToken = (userId) => {
  return jwt.sign(
    { id: userId, type: "refresh", family: Date.now() },
    process.env.JWT_SECRET,
    { 
      expiresIn: "7d",
      algorithm: JWT_ALGORITHM,
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE
    }
  );
};

const verifyToken = (token) => {
  return jwt.verify(token, process.env.JWT_SECRET, {
    algorithms: [JWT_ALGORITHM],
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE
  });
};

exports.register = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return apiResponse(res, null, "Registration successful. Please check your email to verify your account.", 201);
    }

    const hashed = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hashed,
        role: "CUSTOMER",
      },
    });

    const token = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user.id);

    const familyCount = await prisma.refreshToken.count({
      where: { userId: user.id }
    });

    if (familyCount >= REFRESH_TOKEN_FAMILY_SIZE) {
      await prisma.refreshToken.deleteMany({
        where: { userId: user.id }
      });
    }

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);
    
    await prisma.refreshToken.create({
      data: {
        token: refreshToken,
        userId: user.id,
        expiresAt,
      },
    });

    return apiResponse(
      res,
      { token, refreshToken, user: { id: user.id, name: user.name, email: user.email, role: user.role } },
      "User created successfully",
      201
    );
  } catch (error) {
    console.error("Registration error:", error);
    return apiError(res, "An error occurred during registration", 500);
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      return apiError(res, "Invalid credentials", 401);
    }

    if (user.status !== "ACTIVE") {
      return apiError(res, "Account is not active", 403);
    }

    const match = await bcrypt.compare(password, user.password);

    if (!match) {
      return apiError(res, "Invalid credentials", 401);
    }

    const token = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user.id);

    const familyCount = await prisma.refreshToken.count({
      where: { userId: user.id }
    });

    if (familyCount >= REFRESH_TOKEN_FAMILY_SIZE) {
      await prisma.refreshToken.deleteMany({
        where: { userId: user.id }
      });
    }

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);
    
    await prisma.refreshToken.create({
      data: {
        token: refreshToken,
        userId: user.id,
        expiresAt,
      },
    });

    return apiResponse(res, { token, refreshToken, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (error) {
    console.error("Login error:", error);
    return apiError(res, "An error occurred during login", 500);
  }
};

exports.refreshToken = async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return apiError(res, "Refresh token is required", 400);
    }

    let decoded;
    try {
      decoded = verifyToken(refreshToken);
    } catch (err) {
      return apiError(res, "Invalid or expired refresh token", 401);
    }

    if (decoded.type !== "refresh") {
      return apiError(res, "Invalid token type", 401);
    }

    const storedToken = await prisma.refreshToken.findUnique({
      where: { token: refreshToken },
      include: { user: true },
    });

    if (!storedToken || storedToken.expiresAt < new Date()) {
      return apiError(res, "Invalid or expired refresh token", 401);
    }

    const user = await prisma.user.findUnique({
      where: { id: storedToken.userId }
    });

    if (!user || user.status !== "ACTIVE") {
      return apiError(res, "Account is not active", 403);
    }

    const token = generateAccessToken(user);

    return apiResponse(res, { token, message: "Token refreshed successfully" });
  } catch (error) {
    console.error("Token refresh error:", error);
    return apiError(res, "An error occurred while refreshing token", 500);
  }
};

exports.logout = async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (refreshToken) {
      await prisma.refreshToken.deleteMany({
        where: { token: refreshToken },
      });
    }

    return apiResponse(res, null, "Logged out successfully");
  } catch (error) {
    console.error("Logout error:", error);
    return apiError(res, "An error occurred during logout", 500);
  }
};