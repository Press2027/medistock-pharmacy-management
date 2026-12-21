BEGIN;

CREATE TYPE "UserRole_new" AS ENUM (
  'ADMIN',
  'MANAGER',
  'CASHIER',
  'VIEWER'
);

ALTER TABLE "public"."User"
ALTER COLUMN "role" DROP DEFAULT;

ALTER TABLE "public"."User"
ALTER COLUMN "role" TYPE "UserRole_new"
USING (
  CASE "role"::text
    WHEN 'PHARMACIST' THEN 'MANAGER'
    WHEN 'INVENTORY_MANAGER' THEN 'MANAGER'
    ELSE "role"::text
  END
)::"UserRole_new";

ALTER TYPE "UserRole" RENAME TO "UserRole_old";

ALTER TYPE "UserRole_new" RENAME TO "UserRole";

DROP TYPE "UserRole_old";

ALTER TABLE "public"."User"
ALTER COLUMN "role" SET DEFAULT 'CASHIER';

COMMIT;
