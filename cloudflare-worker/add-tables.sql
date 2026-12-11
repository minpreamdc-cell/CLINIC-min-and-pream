CREATE TABLE IF NOT EXISTS "ClinicLedger" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "date" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "amount" REAL NOT NULL,
  "paymentMethod" TEXT NOT NULL DEFAULT 'CASH',
  "referenceNo" TEXT,
  "notes" TEXT,
  "recordedBy" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "ClinicPromotion" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "badgeText" TEXT,
  "validUntil" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "NotificationRule" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "ruleKey" TEXT NOT NULL UNIQUE,
  "nameTh" TEXT NOT NULL,
  "daysOffset" INTEGER NOT NULL DEFAULT 1,
  "channel" TEXT NOT NULL DEFAULT 'LINE',
  "templateMessage" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
