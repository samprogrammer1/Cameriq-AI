-- CreateEnum
CREATE TYPE "MonitoringZoneType" AS ENUM ('YELLOW_LINE', 'PATHWAY', 'EMERGENCY_EXIT', 'NO_STORAGE', 'RESTRICTED');

-- CreateEnum
CREATE TYPE "ExtinguisherStatus" AS ENUM ('PRESENT_VISIBLE', 'PARTIALLY_OBSCURED', 'COMPLETELY_OBSCURED', 'MISSING', 'CAMERA_UNAVAILABLE');

-- CreateEnum
CREATE TYPE "ExtinguisherSensitivity" AS ENUM ('HIGH', 'BALANCED', 'CONSERVATIVE');

-- AlterTable
ALTER TABLE "subscriptions" ADD COLUMN     "max_users" INTEGER NOT NULL DEFAULT 20;

-- CreateTable
CREATE TABLE "organization_model_entitlements" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "model_id" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organization_model_entitlements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_action_entitlements" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "action" "PermissionAction" NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organization_action_entitlements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "monitoring_zones" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "camera_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "zone_type" "MonitoringZoneType" NOT NULL DEFAULT 'YELLOW_LINE',
    "polygon_json" JSONB NOT NULL DEFAULT '[]',
    "target_classes" TEXT[] DEFAULT ARRAY['box', 'pallet', 'trolley', 'forklift', 'car', 'truck']::TEXT[],
    "min_overlap_pct" INTEGER NOT NULL DEFAULT 30,
    "max_duration_sec" INTEGER NOT NULL DEFAULT 300,
    "occlusion_grace_sec" INTEGER NOT NULL DEFAULT 20,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "monitoring_zones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "extinguisher_stations" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "site_id" TEXT NOT NULL,
    "camera_id" TEXT NOT NULL,
    "station_code" TEXT NOT NULL,
    "location_label" TEXT,
    "station_bbox_json" JSONB NOT NULL DEFAULT '{}',
    "access_zone_json" JSONB NOT NULL DEFAULT '[]',
    "missing_threshold_sec" INTEGER NOT NULL DEFAULT 120,
    "visibility_threshold_sec" INTEGER NOT NULL DEFAULT 300,
    "access_threshold_sec" INTEGER NOT NULL DEFAULT 180,
    "sensitivity" "ExtinguisherSensitivity" NOT NULL DEFAULT 'BALANCED',
    "current_status" "ExtinguisherStatus" NOT NULL DEFAULT 'PRESENT_VISIBLE',
    "last_seen_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "extinguisher_stations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "organization_model_entitlements_organization_id_model_id_key" ON "organization_model_entitlements"("organization_id", "model_id");

-- CreateIndex
CREATE UNIQUE INDEX "organization_action_entitlements_organization_id_action_key" ON "organization_action_entitlements"("organization_id", "action");

-- CreateIndex
CREATE INDEX "monitoring_zones_organization_id_camera_id_idx" ON "monitoring_zones"("organization_id", "camera_id");

-- CreateIndex
CREATE INDEX "extinguisher_stations_organization_id_camera_id_idx" ON "extinguisher_stations"("organization_id", "camera_id");

-- CreateIndex
CREATE UNIQUE INDEX "extinguisher_stations_organization_id_station_code_key" ON "extinguisher_stations"("organization_id", "station_code");

-- AddForeignKey
ALTER TABLE "organization_model_entitlements" ADD CONSTRAINT "organization_model_entitlements_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_model_entitlements" ADD CONSTRAINT "organization_model_entitlements_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "ai_models"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_action_entitlements" ADD CONSTRAINT "organization_action_entitlements_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monitoring_zones" ADD CONSTRAINT "monitoring_zones_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monitoring_zones" ADD CONSTRAINT "monitoring_zones_camera_id_fkey" FOREIGN KEY ("camera_id") REFERENCES "cameras"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extinguisher_stations" ADD CONSTRAINT "extinguisher_stations_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extinguisher_stations" ADD CONSTRAINT "extinguisher_stations_site_id_fkey" FOREIGN KEY ("site_id") REFERENCES "sites"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extinguisher_stations" ADD CONSTRAINT "extinguisher_stations_camera_id_fkey" FOREIGN KEY ("camera_id") REFERENCES "cameras"("id") ON DELETE CASCADE ON UPDATE CASCADE;
