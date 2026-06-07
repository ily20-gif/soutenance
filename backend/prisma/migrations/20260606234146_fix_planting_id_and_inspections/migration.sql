/*
  Warnings:

  - The primary key for the `Planting` table will be changed. If it partially fails, the table could be left without primary key constraint.

*/
-- AlterTable
ALTER TABLE "Planting" DROP CONSTRAINT "Planting_pkey",
ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "id" SET DATA TYPE TEXT,
ADD CONSTRAINT "Planting_pkey" PRIMARY KEY ("id");
