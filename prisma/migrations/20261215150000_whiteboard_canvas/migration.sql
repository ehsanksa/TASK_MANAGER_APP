-- AlterTable
ALTER TABLE "Whiteboard" ADD COLUMN "theme" TEXT NOT NULL DEFAULT 'grid';
ALTER TABLE "Whiteboard" ADD COLUMN "documentId" TEXT;

-- AlterTable
ALTER TABLE "WhiteboardNote" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'note';
ALTER TABLE "WhiteboardNote" ADD COLUMN "width" INTEGER NOT NULL DEFAULT 176;
ALTER TABLE "WhiteboardNote" ADD COLUMN "height" INTEGER NOT NULL DEFAULT 120;
ALTER TABLE "WhiteboardNote" ADD COLUMN "taskId" TEXT;
ALTER TABLE "WhiteboardNote" ADD COLUMN "meta" TEXT NOT NULL DEFAULT '{}';

-- CreateTable
CREATE TABLE "TaskDependency" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "blockerId" TEXT NOT NULL,
    "blockedId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TaskDependency_blockerId_fkey" FOREIGN KEY ("blockerId") REFERENCES "Task" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TaskDependency_blockedId_fkey" FOREIGN KEY ("blockedId") REFERENCES "Task" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "TaskDependency_blockerId_blockedId_key" ON "TaskDependency"("blockerId", "blockedId");
CREATE INDEX "TaskDependency_blockedId_idx" ON "TaskDependency"("blockedId");
CREATE INDEX "WhiteboardNote_taskId_idx" ON "WhiteboardNote"("taskId");
