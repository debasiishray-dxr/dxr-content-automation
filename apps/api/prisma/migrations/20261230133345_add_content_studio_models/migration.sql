-- CreateEnum
CREATE TYPE "ContentStatus" AS ENUM ('IDEA', 'DRAFT', 'IN_REVIEW', 'READY');

-- CreateEnum
CREATE TYPE "VariantApprovalStatus" AS ENUM ('UNAPPROVED', 'APPROVED', 'REVOKED');

-- CreateTable
CREATE TABLE "content_posts" (
    "id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "master_caption" TEXT NOT NULL DEFAULT '',
    "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
    "current_revision" INTEGER NOT NULL DEFAULT 1,
    "created_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "content_posts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_variants" (
    "id" UUID NOT NULL,
    "content_post_id" UUID NOT NULL,
    "platform" "Platform" NOT NULL,
    "title" VARCHAR(200),
    "caption" TEXT NOT NULL DEFAULT '',
    "current_revision" INTEGER NOT NULL DEFAULT 1,
    "approval_status" "VariantApprovalStatus" NOT NULL DEFAULT 'UNAPPROVED',
    "approved_revision" INTEGER,
    "approved_at" TIMESTAMPTZ(3),
    "approved_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "content_variants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_media_attachments" (
    "id" UUID NOT NULL,
    "content_post_id" UUID NOT NULL,
    "content_variant_id" UUID,
    "media_asset_id" UUID NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "alt_text" VARCHAR(300),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "content_media_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_revisions" (
    "id" UUID NOT NULL,
    "content_post_id" UUID NOT NULL,
    "revision_number" INTEGER NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "master_caption" TEXT NOT NULL,
    "status" "ContentStatus" NOT NULL,
    "platforms" "Platform"[] DEFAULT ARRAY[]::"Platform"[],
    "media_asset_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "change_summary" VARCHAR(240),
    "restored_from_revision" INTEGER,
    "created_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "content_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_variant_revisions" (
    "id" UUID NOT NULL,
    "content_variant_id" UUID NOT NULL,
    "revision_number" INTEGER NOT NULL,
    "title" VARCHAR(200),
    "caption" TEXT NOT NULL,
    "media_asset_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "change_summary" VARCHAR(240),
    "restored_from_revision" INTEGER,
    "created_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "content_variant_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_variant_approvals" (
    "id" UUID NOT NULL,
    "content_variant_id" UUID NOT NULL,
    "revision_number" INTEGER NOT NULL,
    "action" "VariantApprovalStatus" NOT NULL,
    "note" VARCHAR(500),
    "actor_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "content_variant_approvals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "content_posts_status_idx" ON "content_posts"("status");

-- CreateIndex
CREATE INDEX "content_posts_created_at_idx" ON "content_posts"("created_at" DESC);

-- CreateIndex
CREATE INDEX "content_posts_updated_at_idx" ON "content_posts"("updated_at" DESC);

-- CreateIndex
CREATE INDEX "content_posts_created_by_user_id_idx" ON "content_posts"("created_by_user_id");

-- CreateIndex
CREATE INDEX "content_variants_platform_idx" ON "content_variants"("platform");

-- CreateIndex
CREATE INDEX "content_variants_approval_status_idx" ON "content_variants"("approval_status");

-- CreateIndex
CREATE INDEX "content_variants_content_post_id_idx" ON "content_variants"("content_post_id");

-- CreateIndex
CREATE INDEX "content_variants_approved_by_user_id_idx" ON "content_variants"("approved_by_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "content_variants_content_post_id_platform_key" ON "content_variants"("content_post_id", "platform");

-- CreateIndex
CREATE INDEX "content_media_attachments_content_post_id_idx" ON "content_media_attachments"("content_post_id");

-- CreateIndex
CREATE INDEX "content_media_attachments_content_variant_id_idx" ON "content_media_attachments"("content_variant_id");

-- CreateIndex
CREATE INDEX "content_media_attachments_media_asset_id_idx" ON "content_media_attachments"("media_asset_id");

-- CreateIndex
CREATE INDEX "content_media_attachments_sort_order_idx" ON "content_media_attachments"("sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "content_media_attachments_content_variant_id_media_asset_id_key" ON "content_media_attachments"("content_variant_id", "media_asset_id");

-- CreateIndex
CREATE INDEX "content_revisions_content_post_id_revision_number_idx" ON "content_revisions"("content_post_id", "revision_number" DESC);

-- CreateIndex
CREATE INDEX "content_revisions_created_by_user_id_idx" ON "content_revisions"("created_by_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "content_revisions_content_post_id_revision_number_key" ON "content_revisions"("content_post_id", "revision_number");

-- CreateIndex
CREATE INDEX "content_variant_revisions_content_variant_id_revision_numbe_idx" ON "content_variant_revisions"("content_variant_id", "revision_number" DESC);

-- CreateIndex
CREATE INDEX "content_variant_revisions_created_by_user_id_idx" ON "content_variant_revisions"("created_by_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "content_variant_revisions_content_variant_id_revision_numbe_key" ON "content_variant_revisions"("content_variant_id", "revision_number");

-- CreateIndex
CREATE INDEX "content_variant_approvals_content_variant_id_created_at_idx" ON "content_variant_approvals"("content_variant_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "content_variant_approvals_actor_user_id_idx" ON "content_variant_approvals"("actor_user_id");

-- AddForeignKey
ALTER TABLE "content_posts" ADD CONSTRAINT "content_posts_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_variants" ADD CONSTRAINT "content_variants_content_post_id_fkey" FOREIGN KEY ("content_post_id") REFERENCES "content_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_variants" ADD CONSTRAINT "content_variants_approved_by_user_id_fkey" FOREIGN KEY ("approved_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_media_attachments" ADD CONSTRAINT "content_media_attachments_content_post_id_fkey" FOREIGN KEY ("content_post_id") REFERENCES "content_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_media_attachments" ADD CONSTRAINT "content_media_attachments_content_variant_id_fkey" FOREIGN KEY ("content_variant_id") REFERENCES "content_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_media_attachments" ADD CONSTRAINT "content_media_attachments_media_asset_id_fkey" FOREIGN KEY ("media_asset_id") REFERENCES "media_assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_revisions" ADD CONSTRAINT "content_revisions_content_post_id_fkey" FOREIGN KEY ("content_post_id") REFERENCES "content_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_revisions" ADD CONSTRAINT "content_revisions_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_variant_revisions" ADD CONSTRAINT "content_variant_revisions_content_variant_id_fkey" FOREIGN KEY ("content_variant_id") REFERENCES "content_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_variant_revisions" ADD CONSTRAINT "content_variant_revisions_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_variant_approvals" ADD CONSTRAINT "content_variant_approvals_content_variant_id_fkey" FOREIGN KEY ("content_variant_id") REFERENCES "content_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_variant_approvals" ADD CONSTRAINT "content_variant_approvals_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Enforce uniqueness for master (post-level) media attachments where content_variant_id is NULL.
CREATE UNIQUE INDEX "content_media_attachments_master_unique_idx"
  ON "content_media_attachments"("content_post_id", "media_asset_id")
  WHERE "content_variant_id" IS NULL;
