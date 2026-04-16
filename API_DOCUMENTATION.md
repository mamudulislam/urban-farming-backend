# Urban Farming Platform - API Documentation

## Overview

**Urban Farming Platform** is a RESTful API for managing an interactive urban farming marketplace. The platform enables vendors to list produce and rental spaces, customers to browse and order produce, rent farming spaces, track plants, and engage in community discussions.

**Tech Stack:** Node.js, Express 5, Prisma ORM, PostgreSQL, Socket.IO, JWT Authentication

---

## Base URL

| Environment | URL |
|-------------|-----|
| Local | `http://localhost:5000` |
| API Docs (Swagger) | `http://localhost:5000/api-docs` |

---

## Quick Start

### 1. Installation
```bash
npm install
```

### 2. Database Setup
```bash
# Start PostgreSQL and create database
# DATABASE_URL="postgresql://postgres:password@localhost:5432/urban_farming_db"

# Push schema to database
npm run prisma:push

# Or run migrations
npm run prisma:migrate
```

### 3. Start Server
```bash
# Development (with hot reload)
npm run dev

# Production
npm start
```

### 4. Run Seed Data
```bash
npm run seed
```

---

## Authentication

### Token-Based Authentication

All protected endpoints require a JWT token in the `Authorization` header:

```
Authorization: Bearer <access_token>
```

**Token Features:**
- Access Token: JWT, expires in 7 days
- Refresh Token: Stored in database for token renewal

### Password Requirements
- Minimum 8 characters
- At least 1 uppercase letter
- At least 1 lowercase letter
- At least 1 number

### Rate Limits
| Endpoint | Limit |
|----------|-------|
| Register | 5 requests / 15 minutes |
| Login | 10 requests / 15 minutes |
| Token Refresh | 20 requests / 15 minutes |
| General API | 100 requests / 1 minute |

---

## User Roles

| Role | Permissions |
|------|-------------|
| `ADMIN` | Full system access, manage users, verify vendors/certifications, view all orders |
| `VENDOR` | Manage farm profile, produce listings, rental spaces, view orders for their items |
| `CUSTOMER` | Browse produce, place orders, book rentals, track plants, post in community |

---

## API Endpoints

### 1. Authentication (`/api/auth`)

#### POST /api/auth/register
Register a new user account.

**Request:**
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "Password123"
}
```

**Response (201):**
```json
{
  "success": true,
  "message": "User created successfully",
  "data": {
    "id": "cuid123...",
    "name": "John Doe",
    "email": "john@example.com",
    "role": "CUSTOMER",
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "refreshToken": "uuid-token..."
  },
  "timestamp": "2026-04-16T10:30:00.000Z"
}
```

---

#### POST /api/auth/login
Authenticate user and receive tokens.

**Request:**
```json
{
  "email": "john@example.com",
  "password": "Password123"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "id": "cuid123...",
    "name": "John Doe",
    "email": "john@example.com",
    "role": "CUSTOMER",
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "refreshToken": "uuid-token..."
  },
  "timestamp": "2026-04-16T10:30:00.000Z"
}
```

---

#### POST /api/auth/refresh
Get new access token using refresh token.

**Request:**
```json
{
  "refreshToken": "uuid-token-string"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Token refreshed successfully",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "refreshToken": "new-uuid-token..."
  },
  "timestamp": "2026-04-16T10:30:00.000Z"
}
```

---

#### POST /api/auth/logout
Invalidate refresh token.

**Request:**
```json
{
  "refreshToken": "uuid-token-string"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Logged out successfully",
  "data": null,
  "timestamp": "2026-04-16T10:30:00.000Z"
}
```

---

#### GET /api/auth/me
Get current authenticated user's profile.

**Headers:** `Authorization: Bearer <token>`

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "cuid123...",
    "name": "John Doe",
    "email": "john@example.com",
    "role": "CUSTOMER",
    "status": "ACTIVE",
    "createdAt": "2026-04-01T10:00:00.000Z"
  },
  "timestamp": "2026-04-16T10:30:00.000Z"
}
```

---

### 2. Vendor Profile (`/api/vendor`)

**Requires:** `VENDOR` or `ADMIN` role

#### POST /api/vendor/profile
Create vendor profile (one per user).

**Request:**
```json
{
  "farmName": "Green Valley Farm",
  "farmLocation": "Brooklyn, NY",
  "description": "Organic urban farming since 2020"
}
```

**Response (201):**
```json
{
  "success": true,
  "message": "Vendor profile created",
  "data": {
    "id": "vendor-cuid...",
    "userId": "user-cuid...",
    "farmName": "Green Valley Farm",
    "certificationStatus": "PENDING",
    "farmLocation": "Brooklyn, NY",
    "description": "Organic urban farming since 2020",
    "createdAt": "2026-04-16T10:30:00.000Z"
  },
  "timestamp": "2026-04-16T10:30:00.000Z"
}
```

---

#### GET /api/vendor/profile
Get current vendor's profile.

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "vendor-cuid...",
    "farmName": "Green Valley Farm",
    "certificationStatus": "PENDING",
    "farmLocation": "Brooklyn, NY",
    "description": "Organic urban farming since 2020",
    "createdAt": "2026-04-16T10:30:00.000Z"
  },
  "timestamp": "2026-04-16T10:30:00.000Z"
}
```

---

#### PUT /api/vendor/profile
Update vendor profile.

**Request:**
```json
{
  "farmName": "Green Valley Organic",
  "description": "Updated description"
}
```

---

### 3. Produce (`/api/produce`)

#### GET /api/produce
List approved produce (public, paginated).

**Query Parameters:**
| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| page | integer | 1 | Page number |
| limit | integer | 10 | Items per page (max: 100) |
| category | string | - | Filter by category |

**Example:** `GET /api/produce?page=1&limit=10&category=Vegetables`

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": "produce-cuid...",
      "name": "Organic Tomatoes",
      "description": "Fresh from local farm",
      "price": 5.99,
      "category": "Vegetables",
      "certificationStatus": "APPROVED",
      "availableQuantity": 100,
      "imageUrl": "https://example.com/tomatoes.jpg",
      "vendorId": "vendor-cuid..."
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 50,
    "totalPages": 5
  },
  "timestamp": "2026-04-16T10:30:00.000Z"
}
```

---

#### GET /api/produce/:id
Get single produce item with vendor details.

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "produce-cuid...",
    "name": "Organic Tomatoes",
    "description": "Fresh from local farm",
    "price": 5.99,
    "category": "Vegetables",
    "certificationStatus": "APPROVED",
    "availableQuantity": 100,
    "imageUrl": "https://example.com/tomatoes.jpg",
    "vendor": {
      "id": "vendor-cuid...",
      "farmName": "Green Valley Farm",
      "farmLocation": "Brooklyn, NY"
    }
  },
  "timestamp": "2026-04-16T10:30:00.000Z"
}
```

---

#### POST /api/produce
Add new produce listing. **Requires:** `VENDOR` role

**Request:**
```json
{
  "name": "Organic Tomatoes",
  "description": "Fresh from local farm",
  "price": 5.99,
  "category": "Vegetables",
  "availableQuantity": 100,
  "imageUrl": "https://example.com/tomatoes.jpg"
}
```

**Validation:**
- `name`: Required, 1-100 characters
- `description`: Optional, max 500 characters
- `price`: Required, positive number, max 100000
- `category`: Required, 1-50 characters
- `availableQuantity`: Required, integer 0-10000
- `imageUrl`: Optional, valid URL

---

#### PUT /api/produce/:id
Update produce listing. **Requires:** `VENDOR` role (own items only)

**Request:** (partial update supported)
```json
{
  "price": 6.99,
  "availableQuantity": 80
}
```

---

#### DELETE /api/produce/:id
Delete produce listing. **Requires:** `VENDOR` role (own items only)

**Response (200):**
```json
{
  "success": true,
  "message": "Produce deleted",
  "data": null,
  "timestamp": "2026-04-16T10:30:00.000Z"
}
```

---

### 4. Rental Spaces (`/api/rentals`)

#### GET /api/rentals
List available rental spaces (public, paginated).

**Query Parameters:**
| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| page | integer | 1 | Page number |
| limit | integer | 10 | Items per page (max: 100) |
| location | string | - | Filter by location (case-insensitive) |

**Example:** `GET /api/rentals?location=Brooklyn`

---

#### GET /api/rentals/:id
Get single rental space details.

---

#### POST /api/rentals
Create rental space listing. **Requires:** `VENDOR` role

**Request:**
```json
{
  "location": "Brooklyn, NY",
  "size": "10x10",
  "sizeInSqFt": 100,
  "price": 500,
  "description": "Perfect for urban farming",
  "amenities": "Water access, sunlight exposure"
}
```

**Validation:**
- `location`: Required, 1-200 characters
- `size`: Required, 1-50 characters (e.g., "10x10")
- `sizeInSqFt`: Required, positive integer, max 100000
- `price`: Required, positive number, max 1000000
- `description`: Optional, max 500 characters
- `amenities`: Optional, max 500 characters

---

#### PUT /api/rentals/:id
Update rental space. **Requires:** `VENDOR` role (own spaces only)

---

#### DELETE /api/rentals/:id
Delete rental space. **Requires:** `VENDOR` role (own spaces only)

---

#### POST /api/rentals/book
Book a rental space. **Requires:** Authentication

**Request:**
```json
{
  "rentalSpaceId": "rental-cuid...",
  "startDate": "2026-05-01T00:00:00Z",
  "endDate": "2026-06-01T00:00:00Z"
}
```

**Validation:**
- Start date must be in the future
- End date must be after start date
- Rental space must be available

**Response (201):**
```json
{
  "success": true,
  "message": "Rental booked",
  "data": {
    "id": "rental-cuid...",
    "userId": "user-cuid...",
    "rentalSpaceId": "rental-space-cuid...",
    "startDate": "2026-05-01T00:00:00.000Z",
    "endDate": "2026-06-01T00:00:00.000Z",
    "status": "PENDING",
    "totalPrice": 15500,
    "createdAt": "2026-04-16T10:30:00.000Z"
  },
  "timestamp": "2026-04-16T10:30:00.000Z"
}
```

---

#### GET /api/rentals/my-rentals
Get current user's rental bookings. **Requires:** Authentication

---

### 5. Orders (`/api/orders`)

#### POST /api/orders
Place an order for produce. **Requires:** Authentication

**Request:**
```json
{
  "produceId": "produce-cuid...",
  "quantity": 2
}
```

**Validation:**
- Produce must exist and have sufficient quantity
- Quantity must be positive integer, max 10000

**Response (201):**
```json
{
  "success": true,
  "message": "Order placed",
  "data": {
    "id": "order-cuid...",
    "userId": "user-cuid...",
    "produceId": "produce-cuid...",
    "vendorId": "vendor-user-cuid...",
    "quantity": 2,
    "totalPrice": 11.98,
    "status": "PENDING",
    "orderDate": "2026-04-16T10:30:00.000Z"
  },
  "timestamp": "2026-04-16T10:30:00.000Z"
}
```

---

#### GET /api/orders/my-orders
Get current user's orders with produce details. **Requires:** Authentication

---

#### GET /api/orders
Get all orders (paginated). **Requires:** `ADMIN` role

---

#### PUT /api/orders/:id/status
Update order status. **Requires:** `ADMIN` or vendor who owns the order

**Request:**
```json
{
  "status": "CONFIRMED"
}
```

**Valid Statuses:**
| Status | Description |
|--------|-------------|
| `PENDING` | Order placed, awaiting confirmation |
| `CONFIRMED` | Vendor confirmed the order |
| `SHIPPED` | Order has been shipped |
| `DELIVERED` | Order delivered to customer |
| `CANCELLED` | Order cancelled |

**Note:** Cannot update status of delivered or cancelled orders.

---

### 6. Community Posts (`/api/community`)

#### GET /api/community
List community posts (public, paginated, newest first).

**Query Parameters:**
| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| page | integer | 1 | Page number |
| limit | integer | 10 | Items per page (max: 100) |
| category | string | - | Filter by category |

---

#### GET /api/community/:id
Get single post by ID (public).

---

#### POST /api/community
Create a community post. **Requires:** Authentication

**Request:**
```json
{
  "title": "My Gardening Tips",
  "postContent": "Here are some tips for urban gardening...",
  "category": "Tips"
}
```

**Validation:**
- `title`: Required, 1-200 characters
- `postContent`: Required, 1-5000 characters
- `category`: Optional, max 50 characters

**Note:** Input is XSS-sanitized.

---

#### PUT /api/community/:id
Update own post. **Requires:** Authentication (post owner only)

---

#### DELETE /api/community/:id
Delete own post. **Requires:** Authentication (post owner only)

---

#### POST /api/community/:id/like
Like a community post. **Requires:** Authentication

**Response (200):**
```json
{
  "success": true,
  "message": "Post liked",
  "data": {
    "likes": 42
  },
  "timestamp": "2026-04-16T10:30:00.000Z"
}
```

---

### 7. Plants (`/api/plants`)

**All plant endpoints require authentication.** Users can only manage their own plants.

#### GET /api/plants
Get all plants for current user (ordered by most recently updated).

---

#### GET /api/plants/:id
Get single plant (own plants only).

---

#### POST /api/plants
Add a new plant to track.

**Request:**
```json
{
  "name": "Tomato",
  "variety": "Cherry",
  "plantedDate": "2026-04-01T00:00:00Z",
  "harvestDate": "2026-07-01T00:00:00Z",
  "notes": "Growing well, needs more sunlight",
  "imageUrl": "https://example.com/tomato.jpg"
}
```

**Validation:**
- `name`: Required, 1-100 characters
- `variety`: Optional, max 100 characters
- `plantedDate`: Optional, ISO datetime
- `harvestDate`: Optional, ISO datetime
- `notes`: Optional, max 1000 characters
- `imageUrl`: Optional, valid URL

**Response (201):**
```json
{
  "success": true,
  "message": "Plant added",
  "data": {
    "id": "plant-cuid...",
    "userId": "user-cuid...",
    "name": "Tomato",
    "variety": "Cherry",
    "plantedDate": "2026-04-01T00:00:00.000Z",
    "harvestDate": "2026-07-01T00:00:00.000Z",
    "status": "GERMINATING",
    "health": "HEALTHY",
    "notes": "Growing well, needs more sunlight",
    "imageUrl": "https://example.com/tomato.jpg",
    "updatedAt": "2026-04-16T10:30:00.000Z"
  },
  "timestamp": "2026-04-16T10:30:00.000Z"
}
```

---

#### PUT /api/plants/:id
Update plant details (own plants only).

**Request:**
```json
{
  "status": "GROWING",
  "health": "NEEDS_ATTENTION",
  "notes": "Transplanted to larger pot",
  "harvestDate": "2026-07-15T00:00:00Z"
}
```

**Plant Status Values:**
| Status | Description |
|--------|-------------|
| `GERMINATING` | Seed just planted |
| `GROWING` | Actively growing |
| `MATURE` | Ready to harvest |
| `HARVESTED` | Harvested/completed |

**Plant Health Values:**
| Health | Description |
|--------|-------------|
| `HEALTHY` | Plant is thriving |
| `NEEDS_ATTENTION` | Minor issues detected |
| `SICK` | Plant has issues |
| `DEAD` | Plant has died |

---

#### DELETE /api/plants/:id
Delete plant (own plants only).

---

### 8. Certifications (`/api/certifications`)

#### GET /api/certifications
Get all sustainability certifications. **Requires:** `ADMIN` role

**Query Parameters:**
| Parameter | Type | Description |
|-----------|------|-------------|
| page | integer | Page number |
| limit | integer | Items per page (max: 100) |
| status | string | Filter by status (ACTIVE, REJECTED, PENDING) |

---

#### POST /api/certifications
Submit sustainability certification. **Requires:** `VENDOR` role

**Request:**
```json
{
  "certifyingAgency": "USDA Organic",
  "certificationDate": "2026-01-15T00:00:00Z",
  "expiryDate": "2027-01-15T00:00:00Z",
  "certificateNumber": "USDA-2026-001"
}
```

**Validation:**
- `certifyingAgency`: Required, 1-200 characters
- `certificationDate`: Required, ISO datetime
- `expiryDate`: Optional, ISO datetime
- `certificateNumber`: Required, must be unique, 1-100 characters

---

#### PUT /api/certifications/:id/verify
Verify/update certification status. **Requires:** `ADMIN` role

**Request:**
```json
{
  "status": "ACTIVE"
}
```

**Status Values:** `ACTIVE`, `REJECTED`, `PENDING`

**Note:** When certification is set to ACTIVE, the vendor's certificationStatus is also updated to APPROVED.

---

#### GET /api/certifications/vendors/pending
Get vendors with PENDING certification status. **Requires:** `ADMIN` role

---

#### PUT /api/certifications/vendor/:vendorId/approve
Approve or reject vendor certification. **Requires:** `ADMIN` role

**Request:**
```json
{
  "status": "APPROVED"
}
```

**Status Values:** `APPROVED`, `PENDING`, `REJECTED`

---

## Utility Endpoints

### Health Check
```
GET /health
```

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2026-04-16T10:30:00.000Z"
}
```

---

### Benchmark Data (Admin Only)
```
GET /api/benchmark
GET /api/benchmark?format=json
GET /api/benchmark/recent?limit=50
DELETE /api/benchmark
```

---

## Response Formats

### Success Response
```json
{
  "success": true,
  "message": "Operation successful",
  "data": { ... },
  "timestamp": "2026-04-16T10:30:00.000Z"
}
```

### Paginated Response
```json
{
  "success": true,
  "data": [ ... ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 100,
    "totalPages": 10
  },
  "timestamp": "2026-04-16T10:30:00.000Z"
}
```

### Error Response
```json
{
  "success": false,
  "message": "Error description",
  "errors": [
    {
      "code": "custom",
      "message": "Validation failed",
      "path": ["body", "email"]
    }
  ],
  "timestamp": "2026-04-16T10:30:00.000Z"
}
```

---

## HTTP Status Codes

| Code | Meaning | Usage |
|------|---------|-------|
| 200 | OK | Successful GET, PUT, DELETE |
| 201 | Created | Successful POST |
| 400 | Bad Request | Validation errors |
| 401 | Unauthorized | Missing or invalid token |
| 403 | Forbidden | Insufficient permissions |
| 404 | Not Found | Resource doesn't exist |
| 429 | Too Many Requests | Rate limit exceeded |
| 500 | Internal Server Error | Server error |

---

## WebSocket Events (Socket.IO)

The server supports real-time events via Socket.IO.

### Connection
```javascript
const socket = io('http://localhost:5000', {
  auth: { token: 'jwt_token' }
});
```

### Events

| Event | Direction | Description |
|-------|-----------|-------------|
| `plant:create` | Client → Server | Create plant notification |
| `plant:created` | Server → Client | Plant creation confirmed |
| `plant:update` | Client → Server | Update plant data |
| `plant:updated` | Server → Client | Plant update confirmed |
| `order:status` | Client → Server | Update order status (Admin/Vendor) |
| `order:updated` | Server → Client | Order status changed broadcast |
| `order:statusChanged` | Server → Client | Order status update |

### Rooms
- `user:{userId}` - Private user room
- `vendors` - All vendors
- `admins` - All admins

---

## Security Features

| Feature | Implementation |
|---------|---------------|
| JWT Authentication | Token-based with refresh mechanism |
| Password Hashing | bcrypt with 10 salt rounds |
| Role-Based Access | Middleware for ADMIN, VENDOR, CUSTOMER |
| Rate Limiting | express-rate-limit on all endpoints |
| Security Headers | helmet.js middleware |
| CORS | Configurable allowed origins |
| Input Validation | Zod schema validation |
| XSS Protection | xss library for input sanitization |
| SQL Injection | Prisma ORM parameterized queries |

---

## Database Schema (Prisma)

### Models Overview

```
User (1) ─────────┬──────── (1) VendorProfile
                  ├──────── (N) Order [as customer]
                  ├──────── (N) Order [as vendor]
                  ├──────── (N) CommunityPost
                  ├──────── (N) Rental
                  ├──────── (N) Plant
                  └──────── (N) RefreshToken

VendorProfile (1) ├──────── (N) Produce
                  ├──────── (N) RentalSpace
                  └──────── (N) SustainabilityCert

Produce (1) ─────────────── (N) Order

RentalSpace (1) ─────────── (N) Rental
```

### Enum Values

**Role:** ADMIN, VENDOR, CUSTOMER

**UserStatus:** ACTIVE, INACTIVE, SUSPENDED

**CertificationStatus:** PENDING, APPROVED, REJECTED

**RentalStatus:** PENDING, CONFIRMED, CANCELLED, COMPLETED

**OrderStatus:** PENDING, CONFIRMED, SHIPPED, DELIVERED, CANCELLED

**PlantStatus:** GERMINATING, GROWING, MATURE, HARVESTED

**PlantHealth:** HEALTHY, NEEDS_ATTENTION, SICK, DEAD

---

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | 5000 |
| `NODE_ENV` | Environment | development |
| `DATABASE_URL` | PostgreSQL connection string | - |
| `JWT_SECRET` | JWT signing secret (min 32 chars) | - |
| `ALLOWED_ORIGINS` | CORS allowed origins (comma-separated) | localhost:3000 |

---

## Project Structure

```
urban-farming-backend/
├── prisma/
│   ├── schema.prisma      # Database schema
│   ├── migrations/         # Database migrations
│   └── seed.js           # Seed data script
├── src/
│   ├── app.js            # Express app configuration
│   ├── server.js         # Server entry point
│   ├── config/
│   │   ├── db.js         # Prisma client
│   │   ├── socket.js     # Socket.IO configuration
│   │   └── swagger.js    # Swagger documentation
│   ├── controllers/
│   │   └── auth.controller.js
│   ├── middleware/
│   │   ├── auth.js       # JWT authentication
│   │   ├── role.js       # Role-based access
│   │   ├── response.js   # Response helpers
│   │   ├── requestId.js  # Request ID tracking
│   │   └── timing.js     # Performance timing
│   ├── routes/
│   │   ├── auth.routes.js
│   │   ├── vendor.routes.js
│   │   ├── produce.routes.js
│   │   ├── rental.routes.js
│   │   ├── order.routes.js
│   │   ├── community.routes.js
│   │   ├── plant.routes.js
│   │   └── certification.routes.js
│   └── utils/
│       ├── benchmark.js   # Performance tracking
│       └── pagination.js  # Pagination helpers
├── .env
├── package.json
└── postman_collection.json
```

---

## Available Scripts

| Command | Description |
|---------|-------------|
| `npm start` | Start production server |
| `npm run dev` | Start development server with nodemon |
| `npm run prisma:generate` | Generate Prisma client |
| `npm run prisma:migrate` | Run database migrations |
| `npm run prisma:push` | Push schema to database |
| `npm run seed` | Seed database with sample data |

---

## License

ISC
