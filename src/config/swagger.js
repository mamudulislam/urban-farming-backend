const swaggerSpec = {
  openapi: "3.0.0",
  info: {
    title: "Urban Farming Platform API",
    version: "1.0.0",
    description: "API for Interactive Urban Farming Platform - Connect urban farmers, gardeners, and communities",
    contact: {
      name: "API Support",
      email: "support@urbanfarming.com",
    },
  },
  servers: [
    {
      url: "http://localhost:5000",
      description: "Development server",
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
    },
  },
  security: [
    {
      bearerAuth: [],
    },
  ],
  paths: {
    "/api/auth/register": {
      post: {
        summary: "Register a new user",
        tags: ["Authentication"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["name", "email", "password"],
                properties: {
                  name: { type: "string", example: "John Doe" },
                  email: { type: "string", format: "email", example: "john@example.com" },
                  password: { type: "string", format: "password", example: "password123" },
                  role: { type: "string", enum: ["ADMIN", "VENDOR", "CUSTOMER"], example: "CUSTOMER" },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: "User created successfully",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    success: { type: "boolean" },
                    message: { type: "string" },
                    data: { type: "object" },
                  },
                },
              },
            },
          },
          400: { description: "Validation error" },
        },
      },
    },
    "/api/auth/login": {
      post: {
        summary: "Login user",
        tags: ["Authentication"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["email", "password"],
                properties: {
                  email: { type: "string", format: "email" },
                  password: { type: "string", format: "password" },
                },
              },
            },
          },
        },
        responses: {
          200: { description: "Login successful" },
          401: { description: "Invalid credentials" },
        },
      },
    },
    "/api/auth/me": {
      get: {
        summary: "Get current user",
        tags: ["Authentication"],
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: "User data" },
          401: { description: "Unauthorized" },
        },
      },
    },
    "/api/produce": {
      get: {
        summary: "Get all produce",
        tags: ["Produce"],
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", default: 10 } },
          { name: "category", in: "query", schema: { type: "string" } },
        ],
        responses: {
          200: { description: "Success" },
        },
      },
    },
    "/api/rentals": {
      get: {
        summary: "Get all rental spaces",
        tags: ["Rentals"],
        parameters: [
          { name: "page", in: "query", schema: { type: "integer" } },
          { name: "limit", in: "query", schema: { type: "integer" } },
          { name: "location", in: "query", schema: { type: "string" } },
        ],
        responses: {
          200: { description: "Success" },
        },
      },
    },
    "/api/rentals/book": {
      post: {
        summary: "Book a rental space",
        tags: ["Rentals"],
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["rentalSpaceId", "startDate", "endDate"],
                properties: {
                  rentalSpaceId: { type: "string" },
                  startDate: { type: "string", format: "date" },
                  endDate: { type: "string", format: "date" },
                },
              },
            },
          },
        },
        responses: {
          201: { description: "Rental booked" },
        },
      },
    },
    "/api/orders": {
      post: {
        summary: "Place an order",
        tags: ["Orders"],
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["produceId", "quantity"],
                properties: {
                  produceId: { type: "string" },
                  quantity: { type: "integer" },
                },
              },
            },
          },
        },
        responses: {
          201: { description: "Order placed" },
        },
      },
    },
    "/api/orders/my-orders": {
      get: {
        summary: "Get my orders",
        tags: ["Orders"],
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: "Success" },
        },
      },
    },
    "/api/community": {
      get: {
        summary: "Get community posts",
        tags: ["Community"],
        parameters: [
          { name: "page", in: "query", schema: { type: "integer" } },
          { name: "limit", in: "query", schema: { type: "integer" } },
        ],
        responses: {
          200: { description: "Success" },
        },
      },
      post: {
        summary: "Create community post",
        tags: ["Community"],
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["title", "postContent"],
                properties: {
                  title: { type: "string" },
                  postContent: { type: "string" },
                  category: { type: "string" },
                },
              },
            },
          },
        },
        responses: {
          201: { description: "Post created" },
        },
      },
    },
    "/api/plants": {
      get: {
        summary: "Get user plants",
        tags: ["Plants"],
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: "Success" },
        },
      },
      post: {
        summary: "Add plant",
        tags: ["Plants"],
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["name"],
                properties: {
                  name: { type: "string" },
                  variety: { type: "string" },
                  notes: { type: "string" },
                },
              },
            },
          },
        },
        responses: {
          201: { description: "Plant added" },
        },
      },
    },
    "/api/vendor/profile": {
      get: {
        summary: "Get vendor profile",
        tags: ["Vendor"],
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: "Success" },
        },
      },
      post: {
        summary: "Create vendor profile",
        tags: ["Vendor"],
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["farmName", "farmLocation"],
                properties: {
                  farmName: { type: "string" },
                  farmLocation: { type: "string" },
                  description: { type: "string" },
                },
              },
            },
          },
        },
        responses: {
          201: { description: "Profile created" },
        },
      },
    },
    "/health": {
      get: {
        summary: "Health check",
        responses: {
          200: { description: "OK" },
        },
      },
    },
  },
};

module.exports = swaggerSpec;