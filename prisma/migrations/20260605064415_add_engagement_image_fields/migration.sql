-- AlterTable
ALTER TABLE "Post" ADD COLUMN     "commentsCount" INTEGER,
ADD COLUMN     "engagementSyncedAt" TIMESTAMP(3),
ADD COLUMN     "imageUrl" TEXT,
ADD COLUMN     "linkedinImageUrn" TEXT,
ADD COLUMN     "reactions" INTEGER;
