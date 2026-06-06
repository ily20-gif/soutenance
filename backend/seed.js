const { PrismaClient } = require("@prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");
const pg = require("pg");

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL || "postgresql://postgres:postgres@localhost:5432/agrism?schema=public",
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log("Seeding database...");

  const user = await prisma.user.upsert({
    where: { email: "admin@agrism.com" },
    update: {},
    create: { email: "admin@agrism.com", passwordHash: "hashed_pwd", name: "Admin AGRISM", lang: "fr" },
  });

  const farm = await prisma.farm.upsert({
    where: { id: "farm-01" },
    update: {},
    create: { id: "farm-01", name: "Ferme Agricole Centrale", location: "Meknès, Maroc", userId: user.id },
  });

  const fields = [
    { id: "field-a", name: "Champ A", farmId: farm.id },
    { id: "field-b", name: "Champ B", farmId: farm.id },
    { id: "field-c", name: "Champ C", farmId: farm.id },
  ];
  for (const f of fields) {
    await prisma.field.upsert({ where: { id: f.id }, update: {}, create: f });
  }

  const zones = [
    { id: "zone-a1", name: "Zone A-1", fieldId: "field-a" },
    { id: "zone-a2", name: "Zone A-2", fieldId: "field-a" },
    { id: "zone-a3", name: "Zone A-3", fieldId: "field-a" },
    { id: "zone-b1", name: "Zone B-1", fieldId: "field-b" },
    { id: "zone-b2", name: "Zone B-2", fieldId: "field-b" },
    { id: "zone-b3", name: "Zone B-3", fieldId: "field-b" },
    { id: "zone-c1", name: "Zone C-1", fieldId: "field-c" },
    { id: "zone-c2", name: "Zone C-2", fieldId: "field-c" },
    { id: "zone-c3", name: "Zone C-3", fieldId: "field-c" },
  ];
  for (const z of zones) {
    await prisma.zone.upsert({ where: { id: z.id }, update: {}, create: z });
  }

  const crops = ["Tomato", "Wheat", "Corn", "Potato", "Grape"];
  for (const name of crops) {
    await prisma.cropType.upsert({ where: { id: name.toLowerCase() }, update: {}, create: { id: name.toLowerCase(), name } });
  }

  await prisma.planting.deleteMany();
  await prisma.planting.create({
    data: { fieldId: "field-a", cropTypeId: "tomato", plantedAt: new Date("2026-03-15") },
  });
  await prisma.planting.create({
    data: { fieldId: "field-b", cropTypeId: "wheat", plantedAt: new Date("2026-04-01") },
  });
  await prisma.planting.create({
    data: { fieldId: "field-c", cropTypeId: "corn", plantedAt: new Date("2026-04-10") },
  });

  await prisma.alert.deleteMany();

  const mission = await prisma.droneMission.upsert({
    where: { id: "mission-01" },
    update: { status: "active" },
    create: { id: "mission-01", droneId: "DRONE-01", fieldId: "field-a", status: "active" },
  });

  await prisma.telemetryFrame.deleteMany();

  console.log("Seed complete!");
}

if (require.main === module) {
  main()
    .catch((e) => { console.error(e); process.exit(1); })
    .finally(async () => { await prisma.$disconnect(); });
}

module.exports = main;
