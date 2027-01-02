// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { MAX_STUDENTS } from "@/lib/classroom/shared";

type Row = Record<string, unknown> & { id: string };

/** A tiny in-memory stand-in for the two tables. */
const { store, prisma } = vi.hoisted(() => {
  const store = {
    classrooms: [] as Row[],
    students: [] as Row[],
    down: false,
  };
  let next = 1;
  const check = () => {
    if (store.down) throw new Error("no table");
  };
  const prisma = {
    classroom: {
      create: async ({ data }: { data: object }) => {
        check();
        const row = { id: `c${next++}`, ...data } as Row;
        store.classrooms.push(row);
        return row;
      },
      findUnique: async ({ where }: { where: { code: string } }) => {
        check();
        const row = store.classrooms.find((c) => c.code === where.code);
        return row
          ? {
              ...row,
              students: store.students.filter((s) => s.classroomId === row.id),
            }
          : null;
      },
      updateMany: async ({ where, data }: { where: Row; data: object }) => {
        for (const c of store.classrooms) {
          if (c.id === where.id) Object.assign(c, data);
        }
        return { count: 1 };
      },
      deleteMany: async ({
        where,
      }: {
        where: { id?: string; expiresAt?: { lt: Date } };
      }) => {
        check();
        store.classrooms = store.classrooms.filter((c) =>
          where.id
            ? c.id !== where.id
            : (c.expiresAt as Date) >= where.expiresAt!.lt
        );
        return { count: 1 };
      },
    },
    classroomStudent: {
      create: async ({ data }: { data: object }) => {
        const row = {
          id: `s${next++}`,
          lessons: [],
          badges: [],
          points: 0,
          lastActive: new Date(),
          ...data,
        } as Row;
        store.students.push(row);
        return row;
      },
      updateMany: async ({ where, data }: { where: Row; data: object }) => {
        for (const s of store.students) {
          if (s.id === where.id) Object.assign(s, data);
        }
        return { count: 1 };
      },
      deleteMany: async ({ where }: { where: Row }) => {
        store.students = store.students.filter(
          (s) => s.id !== where.id || s.classroomId !== where.classroomId
        );
        return { count: 1 };
      },
    },
  };
  return { store, prisma };
});

vi.mock("@/lib/prisma", () => ({ default: prisma }));
vi.mock("@/lib/ratelimit", () => ({
  rateLimit: vi.fn(async () => ({ headers: {} })),
}));
vi.mock("@/lib/error-tracking", () => ({ captureApiError: vi.fn() }));

import { POST as create } from "@/app/api/classrooms/route";
import {
  DELETE as destroy,
  GET as read,
} from "@/app/api/classrooms/[code]/route";
import { POST as join } from "@/app/api/classrooms/[code]/students/route";
import {
  DELETE as remove,
  PUT as save,
} from "@/app/api/classrooms/[code]/students/[id]/route";

const request = (method: string, key?: string, body?: unknown) =>
  new NextRequest("https://atlas.example/api/classrooms", {
    method,
    headers: key ? { authorization: `Bearer ${key}` } : {},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const at = (code: string) => ({ params: Promise.resolve({ code }) });
const atStudent = (code: string, id: string) => ({
  params: Promise.resolve({ code, id }),
});

const open = async () =>
  (await create(request("POST", undefined, { name: "Ciencias 5A" }))).json();
const enter = async (code: string, animal = "sloth") =>
  (await join(request("POST", undefined, { animal }), at(code))).json();

const PROGRESS = {
  lessons: ["conservation"],
  badges: ["first-lesson"],
  points: 120,
};

beforeEach(() => {
  store.classrooms = [];
  store.students = [];
  store.down = false;
});

describe("virtual classroom API", () => {
  it("shows the teacher what a student on another device has done", async () => {
    const { code, key } = await open();
    const student = await enter(code.toLowerCase());
    const saved = await save(
      request("PUT", student.key, PROGRESS),
      atStudent(code, student.studentId)
    );
    expect(saved.status).toBe(200);

    const answer = await read(request("GET", key), at(code));
    const view = await answer.json();
    expect(view).toMatchObject({ role: "teacher", name: "Ciencias 5A" });
    expect(view.students).toEqual([
      expect.objectContaining({ animal: "sloth", ...PROGRESS }),
    ]);
    expect(answer.headers.get("cache-control")).toBe("no-store");
  });

  it("never stores a typed name and never sends out a key", async () => {
    const { code, key } = await open();
    const joined = await join(
      request("POST", undefined, { animal: "frog", name: "Ana Mora" }),
      at(code)
    );
    const student = await joined.json();
    expect(JSON.stringify(store)).not.toContain("Ana Mora");
    expect(JSON.stringify(store)).not.toContain(key);
    expect(JSON.stringify(store)).not.toContain(student.key);

    const text = await (await read(request("GET", key), at(code))).text();
    expect(text).not.toMatch(/hash/i);
    const named = await join(
      request("POST", undefined, { animal: "Ana Mora" }),
      at(code)
    );
    expect(named.status).toBe(400);
  });

  it("refuses everyone without the right key", async () => {
    const { code } = await open();
    const ana = await enter(code);
    const zoe = await enter(code, "frog");
    const other = await open();

    expect((await read(request("GET"), at(code))).status).toBe(403);
    expect((await read(request("GET", other.key), at(code))).status).toBe(403);
    expect(
      (
        await save(
          request("PUT", ana.key, PROGRESS),
          atStudent(code, zoe.studentId)
        )
      ).status
    ).toBe(403);
    expect(
      (await remove(request("DELETE", ana.key), atStudent(code, zoe.studentId)))
        .status
    ).toBe(403);
    expect((await destroy(request("DELETE", ana.key), at(code))).status).toBe(
      403
    );
    // A teacher cannot reach into somebody else's classroom either.
    await remove(
      request("DELETE", other.key),
      atStudent(other.code, zoe.studentId)
    );
    expect(store.students).toHaveLength(2);
  });

  it("lets a student leave and the teacher remove or delete", async () => {
    const { code, key } = await open();
    const ana = await enter(code);
    const zoe = await enter(code, "frog");
    await remove(request("DELETE", ana.key), atStudent(code, ana.studentId));
    await remove(request("DELETE", key), atStudent(code, zoe.studentId));
    expect(store.students).toHaveLength(0);
    await destroy(request("DELETE", key), at(code));
    expect((await read(request("GET", key), at(code))).status).toBe(404);
  });

  it("rejects progress that is not possible", async () => {
    const { code } = await open();
    const ana = await enter(code);
    for (const bad of [
      { ...PROGRESS, lessons: ["made-up"] },
      { ...PROGRESS, points: -1 },
      { ...PROGRESS, points: 1e9 },
      null,
    ]) {
      const answer = await save(
        request("PUT", ana.key, bad),
        atStudent(code, ana.studentId)
      );
      expect(answer.status).toBe(400);
    }
  });

  it("closes a full classroom and an unused one", async () => {
    const { code, key } = await open();
    for (let i = 0; i < MAX_STUDENTS; i++) await enter(code);
    const full = await join(
      request("POST", undefined, { animal: "owl" }),
      at(code)
    );
    expect(full.status).toBe(409);

    store.classrooms[0].expiresAt = new Date(Date.now() - 1000);
    expect((await read(request("GET", key), at(code))).status).toBe(404);
    await open();
    expect(store.classrooms).toHaveLength(1);
    expect(store.classrooms[0].code).not.toBe(code);
  });

  it("answers 503 while the tables do not exist", async () => {
    store.down = true;
    const answer = await create(request("POST", undefined, { name: "x" }));
    expect(answer.status).toBe(503);
    expect(await answer.json()).toEqual({ error: "unavailable" });
  });
});
