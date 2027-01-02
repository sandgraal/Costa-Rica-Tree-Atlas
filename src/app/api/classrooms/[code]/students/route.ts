import { randomInt } from "node:crypto";
import { NextRequest } from "next/server";
import { joinClassroomSchema, MAX_STUDENTS } from "@/lib/classroom/shared";
import {
  db,
  fail,
  findClassroom,
  handle,
  hashKey,
  isDuplicate,
  keepAlive,
  newStudentToken,
  ok,
  readJson,
} from "@/lib/classroom/server";

interface RouteParams {
  params: Promise<{ code: string }>;
}

/** POST /api/classrooms/[code]/students: a student joins as an animal. */
export async function POST(request: NextRequest, { params }: RouteParams) {
  return handle(request, "classroom", async () => {
    const body = joinClassroomSchema.safeParse(await readJson(request));
    if (!body.success) return fail("invalid", 400);

    const classroom = await findClassroom((await params).code);
    if (!classroom) return fail("not_found", 404);
    if (classroom.students.length >= MAX_STUDENTS) return fail("full", 409);
    await keepAlive(classroom);

    const key = newStudentToken();
    for (let attempt = 0; ; attempt++) {
      try {
        const student = await db.classroomStudent.create({
          data: {
            classroomId: classroom.id,
            animal: body.data.animal,
            number: randomInt(1, 100),
            tokenHash: hashKey(key),
          },
        });
        return ok({ code: classroom.code, key, studentId: student.id }, 201);
      } catch (error) {
        if (!isDuplicate(error) || attempt >= 29) throw error;
      }
    }
  });
}
