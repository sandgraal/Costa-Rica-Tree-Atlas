import { NextRequest } from "next/server";
import { classroomProgressSchema } from "@/lib/classroom/shared";
import {
  db,
  fail,
  findClassroom,
  handle,
  identifyCaller,
  keepAlive,
  ok,
  readJson,
} from "@/lib/classroom/server";

interface RouteParams {
  params: Promise<{ code: string; id: string }>;
}

/** PUT /api/classrooms/[code]/students/[id]: a student's own progress. */
export async function PUT(request: NextRequest, { params }: RouteParams) {
  return handle(request, "classroom", async () => {
    const { code, id } = await params;
    const body = classroomProgressSchema.safeParse(await readJson(request));
    if (!body.success) return fail("invalid", 400);

    const classroom = await findClassroom(code);
    if (!classroom) return fail("not_found", 404);
    const caller = identifyCaller(request, classroom);
    if (caller?.role !== "student" || caller.student.id !== id) {
      return fail("not_allowed", 403);
    }

    await keepAlive(classroom);
    await db.classroomStudent.updateMany({
      where: { id },
      data: { ...body.data, lastActive: new Date() },
    });
    return ok({ saved: true });
  });
}

/** DELETE: a student leaves, or the teacher removes them. */
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  return handle(request, "classroom", async () => {
    const { code, id } = await params;
    const classroom = await findClassroom(code);
    if (!classroom) return fail("not_found", 404);
    const caller = identifyCaller(request, classroom);
    const allowed =
      caller?.role === "teacher" ||
      (caller?.role === "student" && caller.student.id === id);
    if (!allowed) return fail("not_allowed", 403);

    await db.classroomStudent.deleteMany({
      where: { id, classroomId: classroom.id },
    });
    return ok({ removed: true });
  });
}
