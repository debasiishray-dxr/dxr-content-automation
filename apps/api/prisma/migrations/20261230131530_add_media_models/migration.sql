-- CreateEnum
CREATE TYPE "MediaCategory" AS ENUM ('IMAGE', 'VIDEO', 'AUDIO');

-- CreateEnum
CREATE TYPE "MediaProcessingStatus" AS ENUM ('READY', 'PENDING', 'PROCESSING', 'FAILED');

-- CreateTable
CREATE TABLE "media_assets" (
    "id" UUID NOT NULL,
    "original_filename" VARCHAR(255) NOT NULL,
    "storage_key" VARCHAR(255) NOT NULL,
    "storage_driver" VARCHAR(32) NOT NULL DEFAULT 'local',
    "sha256_hash" CHAR(64) NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "category" "MediaCategory" NOT NULL,
    "file_size" BIGINT NOT NULL,
    "processing_status" "MediaProcessingStatus" NOT NULL DEFAULT 'READY',
    "uploaded_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "media_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_metadata" (
    "id" UUID NOT NULL,
    "media_asset_id" UUID NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "duration_seconds" DOUBLE PRECISION,
    "detected_format" VARCHAR(64),
    "extra" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "media_metadata_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "media_assets_storage_key_key" ON "media_assets"("storage_key");

-- CreateIndex
CREATE UNIQUE INDEX "media_assets_sha256_hash_key" ON "media_assets"("sha256_hash");

-- CreateIndex
CREATE INDEX "media_assets_category_idx" ON "media_assets"("category");

-- CreateIndex
CREATE INDEX "media_assets_created_at_idx" ON "media_assets"("created_at" DESC);

-- CreateIndex
CREATE INDEX "media_assets_processing_status_idx" ON "media_assets"("processing_status");

-- CreateIndex
CREATE INDEX "media_assets_uploaded_by_user_id_idx" ON "media_assets"("uploaded_by_user_id");

-- CreateIndex
CREATE INDEX "media_assets_original_filename_idx" ON "media_assets"("original_filename");

-- CreateIndex
CREATE UNIQUE INDEX "media_metadata_media_asset_id_key" ON "media_metadata"("media_asset_id");

-- AddForeignKey
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_uploaded_by_user_id_fkey" FOREIGN KEY ("uploaded_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_metadata" ADD CONSTRAINT "media_metadata_media_asset_id_fkey" FOREIGN KEY ("media_asset_id") REFERENCES "media_assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
