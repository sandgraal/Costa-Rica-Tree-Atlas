import { NextRequest } from "next/server";
import { createClassroomSchema } from "@/lib/classroom/shared";
import {
  db,
  fail,
  handle,
  hashKey,
  isDuplicate,
  newCode,
  newTeacherKey,
  nextExpiry,
  ok,
  readJson,
} from "@/lib/classroom/server";

/** POST /api/classrooms: a teacher opens a classroom. */
export async function POST(request: NextRequest) {
  return handle(request, "classroomCreate", async () => {
    const body = createClassroomSchema.safeParse(await readJson(request));
    if (!body.success) return fail("invalid", 400);

    // There is no scheduled job, so unused classrooms are cleared out here.
    await db.classroom.deleteMany({ where: { expiresAt: { lt: new Date() } } });

    const key = newTeacherKey();
    for (let attempt = 0; ; attempt++) {
      try {
        const classroom = await db.classroom.create({
          data: {
            code: newCode(),
            name: body.data.name,
            teacherKeyHash: hashKey(key),
            expiresAt: nextExpiry(),
          },
        });
        return ok({ code: classroom.code, key }, 201);
      } catch (error) {
        if (!isDuplicate(error) || attempt >= 4) throw error;
      }
    }
  });
}
