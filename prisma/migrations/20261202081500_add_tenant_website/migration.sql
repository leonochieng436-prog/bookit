CREATE TABLE "TenantWebsite" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "draftConfig" JSONB NOT NULL,
  "publishedConfig" JSONB,
  "publishedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TenantWebsite_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TenantWebsite_tenantId_key" ON "TenantWebsite"("tenantId");
CREATE INDEX "TenantWebsite_tenantId_idx" ON "TenantWebsite"("tenantId");
ALTER TABLE "TenantWebsite"
  ADD CONSTRAINT "TenantWebsite_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
