import { config } from "dotenv";
config({ path: ".env.local" });
config();

import { PrismaClient, Role } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import bcrypt from "bcryptjs";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL,
});
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function main() {
  console.log("🌱 Seeding TechHub database...");

  // ---------------------------------------------------------------------------
  // Admin user
  // ---------------------------------------------------------------------------
  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? "admin@techhub.com";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "Admin@123456";

  const adminHash = await bcrypt.hash(adminPassword, 12);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      passwordHash: adminHash,
      name: "TechHub Admin",
      role: Role.ADMIN,
      isActive: true,
    },
  });

  console.log(`✅ Admin user: ${admin.email}`);

  const techPassword = process.env.SEED_TECH_PASSWORD ?? "Tech@123456";
  const tech = await prisma.user.upsert({
    where: { email: "tech@techhub.com" },
    update: {},
    create: {
      email: "tech@techhub.com",
      passwordHash: await bcrypt.hash(techPassword, 12),
      name: "Rahul Sharma (Technician)",
      phone: "9876543210",
      role: Role.TECHNICIAN,
      isActive: true,
    },
  });
  console.log(`✅ Technician user: ${tech.email}`);

  const custPassword = process.env.SEED_CUSTOMER_PASSWORD ?? "Cust@123456";
  const customer = await prisma.user.upsert({
    where: { email: "customer@techhub.com" },
    update: {},
    create: {
      email: "customer@techhub.com",
      passwordHash: await bcrypt.hash(custPassword, 12),
      name: "Ansh Customer",
      phone: "9876500001",
      role: Role.CUSTOMER,
      isActive: true,
    },
  });
  console.log(`✅ Customer user: ${customer.email}`);

  // ---------------------------------------------------------------------------
  // Sample categories
  // ---------------------------------------------------------------------------
  const categories = await Promise.all([
    prisma.category.upsert({
      where: { slug: "laptops" },
      update: {},
      create: { name: "Laptops", slug: "laptops", description: "Laptops and notebooks" },
    }),
    prisma.category.upsert({
      where: { slug: "desktops" },
      update: {},
      create: { name: "Desktops", slug: "desktops", description: "Desktop computers" },
    }),
    prisma.category.upsert({
      where: { slug: "components" },
      update: {},
      create: { name: "Components", slug: "components", description: "PC parts and components" },
    }),
    prisma.category.upsert({
      where: { slug: "accessories" },
      update: {},
      create: { name: "Accessories", slug: "accessories", description: "Computer accessories" },
    }),
  ]);

  console.log(`✅ ${categories.length} categories created`);

  // ---------------------------------------------------------------------------
  // Sample brands
  // ---------------------------------------------------------------------------
  const brands = await Promise.all([
    prisma.brand.upsert({
      where: { slug: "dell" },
      update: {},
      create: { name: "Dell", slug: "dell" },
    }),
    prisma.brand.upsert({
      where: { slug: "hp" },
      update: {},
      create: { name: "HP", slug: "hp" },
    }),
    prisma.brand.upsert({
      where: { slug: "lenovo" },
      update: {},
      create: { name: "Lenovo", slug: "lenovo" },
    }),
    prisma.brand.upsert({
      where: { slug: "asus" },
      update: {},
      create: { name: "ASUS", slug: "asus" },
    }),
  ]);

  console.log(`✅ ${brands.length} brands created`);

  // ---------------------------------------------------------------------------
  // Warranty rules (default durations per category)
  // ---------------------------------------------------------------------------
  await Promise.all([
    prisma.warrantyRule.upsert({
      where: { categoryId: categories[0].id },
      update: {},
      create: { categoryId: categories[0].id, durationMonths: 12 }, // Laptops: 1 year
    }),
    prisma.warrantyRule.upsert({
      where: { categoryId: categories[1].id },
      update: {},
      create: { categoryId: categories[1].id, durationMonths: 12 }, // Desktops: 1 year
    }),
    prisma.warrantyRule.upsert({
      where: { categoryId: categories[2].id },
      update: {},
      create: { categoryId: categories[2].id, durationMonths: 6 }, // Components: 6 months
    }),
    prisma.warrantyRule.upsert({
      where: { categoryId: categories[3].id },
      update: {},
      create: { categoryId: categories[3].id, durationMonths: 6 }, // Accessories: 6 months
    }),
  ]);

  console.log("✅ Warranty rules created");

  // ---------------------------------------------------------------------------
  // Sample products
  // ---------------------------------------------------------------------------
  const sampleProducts = [
    {
      name: "Dell Inspiron 15 3530",
      slug: "dell-inspiron-15-3530",
      description:
        "15.6-inch laptop with Intel Core i5 processor, 8GB RAM, 512GB SSD.",
      price: 54990,
      compareAtPrice: 61990,
      categoryId: categories[0].id,
      brandId: brands[0].id,
      stock: 20,
      lowStockAt: 5,
      specifications: {
        processor: "Intel Core i5-1335U",
        ram: "8GB DDR4",
        storage: "512GB SSD",
        display: "15.6-inch FHD",
        os: "Windows 11 Home",
      },
    },
    {
      name: "HP Pavilion 14 OLED",
      slug: "hp-pavilion-14-oled",
      description:
        "Thin & light 14-inch OLED ultrabook with Ryzen 7 and 16GB RAM.",
      price: 68990,
      compareAtPrice: 75990,
      categoryId: categories[0].id,
      brandId: brands[1].id,
      stock: 12,
      lowStockAt: 5,
      specifications: {
        processor: "AMD Ryzen 7 7730U",
        ram: "16GB LPDDR4x",
        storage: "512GB NVMe SSD",
        display: "14-inch 2.8K OLED",
        os: "Windows 11 Home",
      },
    },
    {
      name: "Lenovo IdeaCentre AIO 3",
      slug: "lenovo-ideacentre-aio-3",
      description:
        "23.8-inch All-in-One Desktop PC for home, office, and coding.",
      price: 49990,
      compareAtPrice: 54990,
      categoryId: categories[1].id,
      brandId: brands[2].id,
      stock: 7,
      lowStockAt: 3,
      specifications: {
        processor: "Intel Core i5-12450H",
        ram: "16GB DDR4",
        storage: "512GB SSD",
        display: "23.8-inch FHD IPS",
        os: "Windows 11 Home",
      },
    },
    {
      name: "ASUS ROG Strix G16 Gaming Laptop",
      slug: "asus-rog-strix-g16",
      description:
        "High-refresh 165Hz gaming laptop powered by RTX 4060 and Core i7.",
      price: 119990,
      compareAtPrice: 134990,
      categoryId: categories[0].id,
      brandId: brands[3].id,
      stock: 3,
      lowStockAt: 5,
      specifications: {
        processor: "Intel Core i7-13650HX",
        gpu: "NVIDIA RTX 4060 8GB",
        ram: "16GB DDR5",
        storage: "1TB PCIe 4.0 SSD",
        display: "16-inch FHD+ 165Hz",
      },
    },
    {
      name: "ASUS Dual GeForce RTX 4060 OC 8GB",
      slug: "asus-dual-rtx-4060-8gb",
      description:
        "Compact dual-fan GDDR6 graphics card for 1080p/1440p desktop builds.",
      price: 29490,
      compareAtPrice: 32990,
      categoryId: categories[2].id,
      brandId: brands[3].id,
      stock: 9,
      lowStockAt: 4,
      specifications: {
        memory: "8GB GDDR6",
        interface: "PCIe 4.0",
        outputs: "3x DisplayPort 1.4a, 1x HDMI 2.1a",
      },
    },
    {
      name: "Dell Pro Wireless Keyboard & Mouse Combo",
      slug: "dell-pro-wireless-combo",
      description:
        "Multi-device RF + Bluetooth wireless keyboard and optical mouse.",
      price: 3490,
      compareAtPrice: 4290,
      categoryId: categories[3].id,
      brandId: brands[0].id,
      stock: 25,
      lowStockAt: 5,
      specifications: {
        connectivity: "2.4GHz Wireless & Bluetooth 5.0",
        battery: "Up to 36 months",
        compatibility: "Windows / macOS / Linux",
      },
    },
  ];

  for (const item of sampleProducts) {
    const product = await prisma.product.upsert({
      where: { slug: item.slug },
      update: {},
      create: {
        name: item.name,
        slug: item.slug,
        description: item.description,
        price: item.price,
        compareAtPrice: item.compareAtPrice,
        categoryId: item.categoryId,
        brandId: item.brandId,
        images: [],
        specifications: item.specifications,
      },
    });

    await prisma.inventory.upsert({
      where: { productId: product.id },
      update: {},
      create: {
        productId: product.id,
        quantity: item.stock,
        lowStockAt: item.lowStockAt,
      },
    });
  }

  console.log(`✅ ${sampleProducts.length} sample products seeded`);

  console.log("\n🎉 Seed complete!");
  console.log(`\n   Admin login: ${adminEmail} / ${adminPassword}`);
  console.log("   Change these credentials immediately via the admin dashboard.\n");
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
