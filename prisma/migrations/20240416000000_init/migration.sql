-- Urban Farming Platform Database Schema
-- Run this against your PostgreSQL database

-- Create enumerated types
CREATE TYPE "Role" AS ENUM ('ADMIN', 'VENDOR', 'CUSTOMER');
CREATE TYPE "CertStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE "OrderStatus" AS ENUM ('PENDING', 'CONFIRMED', 'SHIPPED', 'DELIVERED', 'CANCELLED');

-- Users table
CREATE TABLE "User" (
    "id" TEXT PRIMARY KEY DEFAULT cuid(),
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL UNIQUE,
    "password" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'CUSTOMER',
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP NOT NULL DEFAULT now()
);

-- Vendor Profiles table
CREATE TABLE "VendorProfile" (
    "id" TEXT PRIMARY KEY DEFAULT cuid(),
    "userId" TEXT NOT NULL UNIQUE,
    "farmName" TEXT NOT NULL,
    "certificationStatus" "CertStatus" NOT NULL DEFAULT 'PENDING',
    "farmLocation" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
    CONSTRAINT "VendorProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE);

-- Produce table
CREATE TABLE "Produce" (
    "id" TEXT PRIMARY KEY DEFAULT cuid(),
    "vendorId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "price" DOUBLE PRECISION NOT NULL,
    "category" TEXT NOT NULL,
    "certificationStatus" "CertStatus" NOT NULL DEFAULT 'PENDING',
    "availableQuantity" INTEGER NOT NULL DEFAULT 0,
    "imageUrl" TEXT,
    "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
    CONSTRAINT "Produce_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "VendorProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE);

-- Rental Spaces table
CREATE TABLE "RentalSpace" (
    "id" TEXT PRIMARY KEY DEFAULT cuid(),
    "vendorId" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "size" TEXT NOT NULL,
    "sizeInSqFt" INTEGER NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "availability" BOOLEAN NOT NULL DEFAULT true,
    "description" TEXT,
    "amenities" TEXT,
    "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
    CONSTRAINT "RentalSpace_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "VendorProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE);

-- Rentals table
CREATE TABLE "Rental" (
    "id" TEXT PRIMARY KEY DEFAULT cuid(),
    "userId" TEXT NOT NULL,
    "rentalSpaceId" TEXT NOT NULL,
    "startDate" TIMESTAMP NOT NULL,
    "endDate" TIMESTAMP NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'PENDING',
    "totalPrice" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
    CONSTRAINT "Rental_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Rental_rentalSpaceId_fkey" FOREIGN KEY ("rentalSpaceId") REFERENCES "RentalSpace" ("id") ON DELETE CASCADE ON UPDATE CASCADE);

-- Orders table
CREATE TABLE "Order" (
    "id" TEXT PRIMARY KEY DEFAULT cuid(),
    "userId" TEXT NOT NULL,
    "produceId" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "totalPrice" DOUBLE PRECISION NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'PENDING',
    "orderDate" TIMESTAMP NOT NULL DEFAULT now(),
    CONSTRAINT "Order_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Order_produceId_fkey" FOREIGN KEY ("produceId") REFERENCES "Produce" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Order_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE);

-- Community Posts table
CREATE TABLE "CommunityPost" (
    "id" TEXT PRIMARY KEY DEFAULT cuid(),
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "postContent" TEXT NOT NULL,
    "category" TEXT,
    "likes" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
    "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
    CONSTRAINT "CommunityPost_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE);

-- Plants table
CREATE TABLE "Plant" (
    "id" TEXT PRIMARY KEY DEFAULT cuid(),
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "variety" TEXT,
    "plantedDate" TIMESTAMP NOT NULL DEFAULT now(),
    "harvestDate" TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'GERMINATING',
    "health" TEXT NOT NULL DEFAULT 'HEALTHY',
    "notes" TEXT,
    "imageUrl" TEXT,
    "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
    CONSTRAINT "Plant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE);

-- Sustainability Certifications table
CREATE TABLE "SustainabilityCert" (
    "id" TEXT PRIMARY KEY DEFAULT cuid(),
    "vendorId" TEXT NOT NULL,
    "certifyingAgency" TEXT NOT NULL,
    "certificationDate" TIMESTAMP NOT NULL,
    "expiryDate" TIMESTAMP,
    "certificateNumber" TEXT NOT NULL UNIQUE,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    CONSTRAINT "SustainabilityCert_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "VendorProfile" ("id") ON DELETE CASCADE ON UPDATE CASCADE);

-- Create indexes for better performance
CREATE INDEX "User_email_idx" ON "User" ("email");
CREATE INDEX "User_role_idx" ON "User" ("role");
CREATE INDEX "Produce_vendorId_idx" ON "Produce" ("vendorId");
CREATE INDEX "Produce_category_idx" ON "Produce" ("category");
CREATE INDEX "RentalSpace_vendorId_idx" ON "RentalSpace" ("vendorId");
CREATE INDEX "Rental_userId_idx" ON "Rental" ("userId");
CREATE INDEX "Order_userId_idx" ON "Order" ("userId");
CREATE INDEX "Order_produceId_idx" ON "Order" ("produceId");
CREATE INDEX "CommunityPost_userId_idx" ON "CommunityPost" ("userId");
CREATE INDEX "Plant_userId_idx" ON "Plant" ("userId");
CREATE INDEX "SustainabilityCert_vendorId_idx" ON "SustainabilityCert" ("vendorId");

-- Add foreign key constraints for User relations (after Order table is created)
ALTER TABLE "User" ADD CONSTRAINT "User_orders_fkey" FOREIGN KEY ("id") REFERENCES "Order" ("userId") ON DELETE CASCADE;
ALTER TABLE "User" ADD CONSTRAINT "User_vendorOrders_fkey" FOREIGN KEY ("id") REFERENCES "Order" ("vendorId") ON DELETE CASCADE;