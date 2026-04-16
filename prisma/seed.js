const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcrypt");

const prisma = new PrismaClient();

const roles = ["ADMIN", "VENDOR", "CUSTOMER"];
const categories = ["Vegetables", "Fruits", "Herbs", "Seeds", "Plants", "Tools"];
const postCategories = ["Tips", "Techniques", "Recipes", "General"];
const produceNames = [
  { name: "Organic Tomatoes", category: "Vegetables", price: 3.99 },
  { name: "Fresh Basil", category: "Herbs", price: 2.49 },
  { name: "Heirloom Carrots", category: "Vegetables", price: 2.99 },
  { name: "Green Lettuce", category: "Vegetables", price: 1.99 },
  { name: "Mint Plants", category: "Herbs", price: 3.49 },
  { name: "Cherry Tomatoes", category: "Vegetables", price: 4.49 },
  { name: "Organic Kale", category: "Vegetables", price: 3.29 },
  { name: "Rosemary", category: "Herbs", price: 2.99 },
  { name: "Bell Peppers", category: "Vegetables", price: 3.99 },
  { name: "Cilantro", category: "Herbs", price: 1.79 },
  { name: "Zucchini", category: "Vegetables", price: 2.49 },
  { name: "Cucumber", category: "Vegetables", price: 1.99 },
  { name: "Spinach", category: "Vegetables", price: 3.49 },
  { name: "Strawberry Plants", category: "Plants", price: 5.99 },
  { name: "Blueberry Bush", category: "Plants", price: 12.99 },
  { name: "Tomato Seeds", category: "Seeds", price: 3.49 },
  { name: "Carrot Seeds", category: "Seeds", price: 2.99 },
  { name: "Garden Trowel", category: "Tools", price: 12.99 },
  { name: "Pruning Shears", category: "Tools", price: 18.99 },
  { name: "Watering Can", category: "Tools", price: 9.99 },
];
const farmNames = [
  "Green Valley Farm", "Urban Roots", "Metro Garden", "City Harvest", "Eco Grow",
  "Fresh Start Farm", "Green Earth Gardens", "Organic Oasis", "Sustainable Seeds", "Urban Harvest Co",
];
const locations = [
  "Brooklyn, NY", "Queens, NY", "Manhattan, NY", "Bronx, NY", "Staten Island, NY",
  "Los Angeles, CA", "San Francisco, CA", "Chicago, IL", "Austin, TX", "Seattle, WA",
];
const sizes = ["Small (100 sq ft)", "Medium (250 sq ft)", "Large (500 sq ft)"];
const plantStatuses = ["GERMINATING", "GROWING", "FLOWERING", "FRUITING", "READY"];
const healthStatuses = ["HEALTHY", "FAIR", "POOR"];
const postTitles = [
  { title: "Best soil for tomatoes?", category: "Tips" },
  { title: "How to start composting", category: "Techniques" },
  { title: "My urban garden setup", category: "General" },
  { title: "Organic pest control methods", category: "Techniques" },
  { title: "Watering schedule for beginners", category: "Tips" },
  { title: "Container gardening guide", category: "Techniques" },
  { title: "Growing herbs in apartments", category: "Tips" },
  { title: "Seasonal planting calendar", category: "Techniques" },
  { title: "Composting in small spaces", category: "Tips" },
  { title: "Vertical farming ideas", category: "Techniques" },
];

async function seed() {
  console.log("Starting seed...");

  try {
    await prisma.sustainabilityCert.deleteMany();
    await prisma.plant.deleteMany();
    await prisma.communityPost.deleteMany();
    await prisma.rental.deleteMany();
    await prisma.order.deleteMany();
    await prisma.produce.deleteMany();
    await prisma.rentalSpace.deleteMany();
    await prisma.vendorProfile.deleteMany();
    await prisma.user.deleteMany();
  } catch (e) {
    console.log("Tables empty, continuing...");
  }

  const hashedPassword = await bcrypt.hash("password123", 10);

  const adminUser = await prisma.user.create({
    data: {
      name: "Admin User",
      email: "admin@urbanfarming.com",
      password: hashedPassword,
      role: "ADMIN",
    },
  });
  console.log("Created admin:", adminUser.email);

  const vendors = [];
  for (let i = 0; i < 10; i++) {
    const vendor = await prisma.user.create({
      data: {
        name: `Vendor ${i + 1}`,
        email: `vendor${i + 1}@urbanfarming.com`,
        password: hashedPassword,
        role: "VENDOR",
      },
    });

    const vendorProfile = await prisma.vendorProfile.create({
      data: {
        userId: vendor.id,
        farmName: farmNames[i],
        farmLocation: locations[i],
        certificationStatus: i < 7 ? "APPROVED" : "PENDING",
        description: `Organic farm in ${locations[i]}`,
      },
    });
    vendors.push({ vendor, vendorProfile });
  }
  console.log("Created 10 vendors");

  const customers = [];
  for (let i = 0; i < 20; i++) {
    const customer = await prisma.user.create({
      data: {
        name: `Customer ${i + 1}`,
        email: `customer${i + 1}@example.com`,
        password: hashedPassword,
        role: "CUSTOMER",
      },
    });
    customers.push(customer);
  }
  console.log("Created 20 customers");

  const produceList = [];
  for (let i = 0; i < 100; i++) {
    const vendorIdx = i % 10;
    const vendorProfile = vendors[vendorIdx].vendorProfile;
    const produceInfo = produceNames[i % produceNames.length];
    const produce = await prisma.produce.create({
      data: {
        vendorId: vendorProfile.id,
        name: `${produceInfo.name} - Batch ${Math.floor(i / 20) + 1}`,
        description: `Fresh ${produceInfo.name.toLowerCase()} from ${vendors[vendorIdx].vendorProfile.farmName}`,
        price: produceInfo.price + (i % 3) * 0.5,
        category: produceInfo.category,
        certificationStatus: vendorIdx < 7 ? "APPROVED" : "PENDING",
        availableQuantity: Math.floor(Math.random() * 100) + 10,
        imageUrl: `https://example.com/images/produce${i}.jpg`,
      },
    });
    produceList.push(produce);
  }
  console.log("Created 100 products");

  for (let i = 0; i < 10; i++) {
    const vendorIdx = i;
    const vendorProfile = vendors[vendorIdx].vendorProfile;
    for (let j = 0; j < 3; j++) {
      const sizeInfo = sizes[j];
      const sizeVal = sizeInfo.match(/\d+/)[0];
      await prisma.rentalSpace.create({
        data: {
          vendorId: vendorProfile.id,
          location: locations[vendorIdx],
          size: sizeInfo,
          sizeInSqFt: parseInt(sizeVal),
          price: parseInt(sizeVal) * 0.5,
          availability: Math.random() > 0.2,
          description: `${sizeInfo} plot available in ${locations[vendorIdx]}`,
          amenities: "Water access, fence included",
        },
      });
    }
  }
  console.log("Created 30 rental spaces");

  for (let i = 0; i < 20; i++) {
    const customerIdx = i % customers.length;
    const customer = customers[customerIdx];
    const produceIdx = Math.floor(Math.random() * produceList.length);
    const produce = produceList[produceIdx];
    const quantity = Math.floor(Math.random() * 5) + 1;

    // Get vendor user ID from vendorProfile
    const vendorProfile = await prisma.vendorProfile.findUnique({ where: { id: produce.vendorId } });

    await prisma.order.create({
      data: {
        userId: customer.id,
        produceId: produce.id,
        vendorId: vendorProfile.userId,
        quantity,
        totalPrice: produce.price * quantity,
        status: ["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED"][Math.floor(Math.random() * 4)],
      },
    });
  }
  console.log("Created 20 orders");

  for (let i = 0; i < 30; i++) {
    const userIdx = i % customers.length;
    const customer = customers[userIdx];
    const postInfo = postTitles[i % postTitles.length];
    await prisma.communityPost.create({
      data: {
        userId: customer.id,
        title: `${postInfo.title} ${Math.floor(i / 10) + 1}`,
        postContent: `This is a helpful post about ${postInfo.title.toLowerCase()}. Sharing my experience from the urban garden.`,
        category: postInfo.category,
        likes: Math.floor(Math.random() * 50),
      },
    });
  }
  console.log("Created 30 community posts");

  for (let i = 0; i < 50; i++) {
    const customerIdx = i % customers.length;
    const customer = customers[customerIdx];
    const plantNames = ["Tomato", "Basil", "Carrot", "Lettuce", "Mint", "Pepper", "Cucumber", "Spinach", "Kale", "Rosemary"];
    await prisma.plant.create({
      data: {
        userId: customer.id,
        name: plantNames[i % plantNames.length],
        variety: `Variety ${Math.floor(i / 10) + 1}`,
        plantedDate: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000),
        harvestDate: new Date(Date.now() + Math.random() * 30 * 24 * 60 * 60 * 1000),
        status: plantStatuses[i % plantStatuses.length],
        health: healthStatuses[i % healthStatuses.length],
        notes: `Growing well in container ${i + 1}`,
      },
    });
  }
  console.log("Created 50 plants");

  for (let i = 0; i < 5; i++) {
    const vendorProfile = vendors[i].vendorProfile;
    await prisma.sustainabilityCert.create({
      data: {
        vendorId: vendorProfile.id,
        certifyingAgency: ["USDA Organic", "Certified Naturally Grown", "Green America"][i % 3],
        certificationDate: new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000),
        expiryDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        certificateNumber: `CERT-${1000 + i}`,
        status: "ACTIVE",
      },
    });
  }
  console.log("Created 5 sustainability certifications");

  console.log("Database seeded successfully!");
}

seed()
  .catch((e) => {
    console.error("Seed error:", e);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });