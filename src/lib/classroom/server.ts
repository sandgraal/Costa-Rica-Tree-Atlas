/** Server side of the virtual classrooms. See docs/CLASSROOMS.md. */
import {
  createHash,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import prismaClient from "@/lib/prisma";
import { captureApiError } from "@/lib/error-tracking";
import { rateLimit } from "@/lib/ratelimit";
import {
  CODE_ALPHABET,
  CODE_LENGTH,
  cleanCode,
  TEACHER_KEY_LENGTH,
  UNUSED_DAYS,
  type ClassroomView,
} from "./shared";

export interface StudentRow {
  id: string;
  animal: string;
  number: number;
  tokenHash: string;
  lessons: string[];
  badges: string[];
  points: number;
  lastActive: Date;
}

export interface ClassroomRow {
  id: string;
  code: string;
  name: string;
  teacherKeyHash: string;
  expiresAt: Date;
  students: StudentRow[];
}

type Args = Record<string, unknown>;

// prisma.ts is untyped on purpose (see its header), so name what is used here.
interface ClassroomDb {
  classroom: {
    create(args: Args): Promise<ClassroomRow>;
    findUnique(args: Args): Promise<ClassroomRow | null>;
    updateMany(args: Args): Promise<{ count: number }>;
    deleteMany(args: Args): Promise<{ count: number }>;
  };
  classroomStudent: {
    create(args: Args): Promise<StudentRow>;
    updateMany(args: Args): Promise<{ count: number }>;
    deleteMany(args: Args): Promise<{ count: number }>;
  };
}

export const db = prismaClient as unknown as ClassroomDb;

const randomText = (length: number) =>
  Array.from({ length }, () =>
    CODE_ALPHABET.charAt(randomInt(CODE_ALPHABET.length))
  ).join("");

export const newCode = () => randomText(CODE_LENGTH);
export const newTeacherKey = () => randomText(TEACHER_KEY_LENGTH);
export const newStudentToken = () => randomBytes(24).toString("hex");

export const hashKey = (key: string) =>
  createHash("sha256").update(key).digest("hex");

const sameHash = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export const nextExpiry = () =>
  new Date(Date.now() + UNUSED_DAYS * 24 * 60 * 60 * 1000);

const errorCode = (error: unknown) =>
  typeof error === "object" && error !== null && "code" in error
    ? (error as { code: unknown }).code
    : undefined;

/** Prisma: unique constraint failed. */
export const isDuplicate = (error: unknown) => errorCode(error) === "P2002";

export const fail = (error: string, status: number) =>
  NextResponse.json({ error }, { status, headers: NO_STORE });

const NO_STORE = { "Cache-Control": "no-store" };

export const ok = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: NO_STORE });

/** Rate limit, run, and turn faults into answers the page can explain. */
export async function handle(
  request: NextRequest,
  limit: "classroom" | "classroomCreate",
  run: () => Promise<NextResponse>
): Promise<NextResponse> {
  const limited = await rateLimit(request, limit);
  if ("response" in limited) return limited.response;
  try {
    return await run();
  } catch (error) {
    captureApiError(error, request.nextUrl.pathname, request.method);
    return fail("unavailable", 503);
  }
}

export async function readJson(request: NextRequest): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export async function findClassroom(
  rawCode: string
): Promise<ClassroomRow | null> {
  const code = cleanCode(rawCode);
  if (code.length !== CODE_LENGTH) return null;
  const classroom = await db.classroom.findUnique({
    where: { code },
    include: {
      students: { orderBy: [{ points: "desc" }, { joinedAt: "asc" }] },
    },
  });
  return classroom && classroom.expiresAt > new Date() ? classroom : null;
}

export type Caller =
  { role: "teacher" } | { role: "student"; student: StudentRow };

/** Who is asking, from the key sent in the Authorization header. */
export function identifyCaller(
  request: NextRequest,
  classroom: ClassroomRow
): Caller | null {
  const key = request.headers
    .get("authorization")
    ?.match(/^Bearer (\S+)$/)?.[1];
  if (!key) return null;
  const hash = hashKey(key);
  if (sameHash(hash, classroom.teacherKeyHash)) return { role: "teacher" };
  const student = classroom.students.find((s) => sameHash(hash, s.tokenHash));
  return student ? { role: "student", student } : null;
}

export function toView(classroom: ClassroomRow, caller: Caller): ClassroomView {
  return {
    code: classroom.code,
    name: classroom.name,
    role: caller.role,
    studentId: caller.role === "student" ? caller.student.id : null,
    // Listed field by field so a key hash can never slip into an answer.
    students: classroom.students.map((s) => ({
      id: s.id,
      animal: s.animal as ClassroomView["students"][number]["animal"],
      number: s.number,
      lessons: s.lessons,
      badges: s.badges,
      points: s.points,
      lastActive: s.lastActive.toISOString(),
    })),
  };
}

/** Keeps a classroom alive while it is used, writing at most once a day. */
export async function keepAlive(classroom: ClassroomRow) {
  const next = nextExpiry();
  if (next.getTime() - classroom.expiresAt.getTime() < 24 * 60 * 60 * 1000) {
    return;
  }
  await db.classroom.updateMany({
    where: { id: classroom.id },
    data: { expiresAt: next },
  });
}
