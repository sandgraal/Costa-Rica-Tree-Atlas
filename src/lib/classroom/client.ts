/** Browser side of the virtual classrooms. See docs/CLASSROOMS.md. */
import { z } from "zod";
import { createStorage } from "@/lib/storage/safe-storage";
import {
  classroomAccessSchema,
  classroomProgressSchema,
  classroomViewSchema,
  CLASSROOM_LESSONS,
  type ClassroomAnimal,
} from "./shared";

export const accessStorage = createStorage({
  key: "costa-rica-tree-atlas-classroom-access",
  schema: classroomAccessSchema,
});

const ERRORS = {
  invalid: "errorInvalid",
  not_found: "errorNotFound",
  not_allowed: "errorNotAllowed",
  full: "errorFull",
  busy: "errorBusy",
  offline: "errorOffline",
  unavailable: "errorUnavailable",
} as const;

export type ClassroomError = keyof typeof ERRORS;

/** Message key, inside the "classroom" texts, for an error. */
export const errorText = (error: ClassroomError) =>
  // eslint-disable-next-line security/detect-object-injection -- typed key
  ERRORS[error];

export type Result<T> =
  { ok: true; data: T } | { ok: false; error: ClassroomError };

async function call<T>(
  schema: z.ZodType<T>,
  method: string,
  path: string,
  { key, body }: { key?: string; body?: unknown } = {}
): Promise<Result<T>> {
  let response: Response;
  try {
    response = await fetch(`/api/classrooms${path}`, {
      method,
      cache: "no-store",
      headers: {
        ...(key && { Authorization: `Bearer ${key}` }),
        ...(body !== undefined && { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    return { ok: false, error: "offline" };
  }
  if (response.status === 429) return { ok: false, error: "busy" };
  const answer: unknown = await response.json().catch(() => null);
  if (response.ok) {
    const parsed = schema.safeParse(answer);
    if (parsed.success) return { ok: true, data: parsed.data };
  }
  const error = z
    .object({ error: z.enum(["invalid", "not_found", "not_allowed", "full"]) })
    .safeParse(answer);
  return { ok: false, error: error.success ? error.data.error : "unavailable" };
}

const done = z.unknown();
const at = (code: string, studentId?: string) =>
  `/${encodeURIComponent(code)}${
    studentId === undefined ? "" : `/students/${encodeURIComponent(studentId)}`
  }`;

export const createClassroom = (name: string) =>
  call(z.object({ code: z.string(), key: z.string() }), "POST", "", {
    body: { name },
  });

export const joinClassroom = (code: string, animal: ClassroomAnimal) =>
  call(
    z.object({ code: z.string(), key: z.string(), studentId: z.string() }),
    "POST",
    `${at(code)}/students`,
    { body: { animal } }
  );

export const loadClassroom = (code: string, key: string) =>
  call(classroomViewSchema, "GET", at(code), { key });

export const deleteClassroom = (code: string, key: string) =>
  call(done, "DELETE", at(code), { key });

export const removeStudent = (code: string, key: string, studentId: string) =>
  call(done, "DELETE", at(code, studentId), { key });

/**
 * Sends this device's progress if it belongs to a student in a classroom.
 * Failures are left alone: the next lesson or classroom visit sends it again.
 */
export async function sendClassroomProgress(progress: {
  lessons: string[];
  badges: string[];
  points: number;
}): Promise<void> {
  const access = accessStorage.get();
  if (access?.role !== "student") return;
  const body = classroomProgressSchema.safeParse({
    lessons: CLASSROOM_LESSONS.filter((id) => progress.lessons.includes(id)),
    badges: progress.badges.filter(Boolean),
    points: Math.min(Math.max(Math.round(progress.points), 0), 100_000),
  });
  if (!body.success) return;
  await call(done, "PUT", at(access.code, access.studentId), {
    key: access.key,
    body: body.data,
  });
}
