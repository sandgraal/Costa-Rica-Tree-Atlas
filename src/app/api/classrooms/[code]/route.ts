import { NextRequest } from "next/server";
import {
  db,
  fail,
  findClassroom,
  handle,
  identifyCaller,
  keepAlive,
  ok,
  toView,
} from "@/lib/classroom/server";

interface RouteParams {
  params: Promise<{ code: string }>;
}

/** GET /api/classrooms/[code]: the class list, for its teacher and students. */
export async function GET(request: NextRequest, { params }: RouteParams) {
  return handle(request, "classroom", async () => {
    const classroom = await findClassroom((await params).code);
    if (!classroom) return fail("not_found", 404);
    const caller = identifyCaller(request, classroom);
    if (!caller) return fail("not_allowed", 403);
    await keepAlive(classroom);
    return ok(toView(classroom, caller));
  });
}

/** DELETE /api/classrooms/[code]: the teacher deletes the class and its list. */
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  return handle(request, "classroom", async () => {
    const classroom = await findClassroom((await params).code);
    if (!classroom) return fail("not_found", 404);
    if (identifyCaller(request, classroom)?.role !== "teacher") {
      return fail("not_allowed", 403);
    }
    await db.classroom.deleteMany({ where: { id: classroom.id } });
    return ok({ deleted: true });
  });
}
