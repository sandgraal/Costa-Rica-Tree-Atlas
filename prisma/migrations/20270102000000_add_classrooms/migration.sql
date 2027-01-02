-- Virtual classrooms: a teacher shares a code, students join under an animal
-- nickname. No names, emails, IP addresses or accounts of students are stored.

-- CreateTable
CREATE TABLE "classrooms" (
    "id" TEXT NOT NULL,
    "code" VARCHAR(6) NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "teacher_key_hash" VARCHAR(64) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "classrooms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "classroom_students" (
    "id" TEXT NOT NULL,
    "classroom_id" TEXT NOT NULL,
    "animal" VARCHAR(20) NOT NULL,
    "number" INTEGER NOT NULL,
    "token_hash" VARCHAR(64) NOT NULL,
    "lessons" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "badges" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "points" INTEGER NOT NULL DEFAULT 0,
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_active" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "classroom_students_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "classrooms_code_key" ON "classrooms"("code");

-- CreateIndex
CREATE INDEX "classrooms_expires_at_idx" ON "classrooms"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "classroom_students_classroom_id_animal_number_key" ON "classroom_students"("classroom_id", "animal", "number");

-- AddForeignKey
ALTER TABLE "classroom_students" ADD CONSTRAINT "classroom_students_classroom_id_fkey" FOREIGN KEY ("classroom_id") REFERENCES "classrooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Deny-by-default RLS, like every other table (see docs/DATABASE.md).
ALTER TABLE "classrooms" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "classroom_students" ENABLE ROW LEVEL SECURITY;
