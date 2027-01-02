/**
 * Virtual classroom rules shared by the browser and the API.
 *
 * Students are children, so nothing a student types is ever sent: the nickname
 * is an animal picked from this list plus a number chosen by the server.
 */
import { z } from "zod";

export const CLASSROOM_ANIMALS = {
  sloth: "🦥",
  monkey: "🐒",
  macaw: "🦜",
  hummingbird: "🐦",
  iguana: "🦎",
  frog: "🐸",
  turtle: "🐢",
  jaguar: "🐆",
  butterfly: "🦋",
  dolphin: "🐬",
  whale: "🐋",
  deer: "🦌",
  owl: "🦉",
  crocodile: "🐊",
  bat: "🦇",
  raccoon: "🦝",
} as const;

export type ClassroomAnimal = keyof typeof CLASSROOM_ANIMALS;

export const ANIMAL_KEYS = Object.keys(CLASSROOM_ANIMALS) as [
  ClassroomAnimal,
  ...ClassroomAnimal[],
];

export const CLASSROOM_LESSONS = [
  "biodiversity-intro",
  "tree-identification",
  "conservation",
  "ecosystem-services",
] as const;

export const CLASSROOM_BADGES = {
  "first-lesson": "🌱",
  "biodiversity-master": "🌳",
  "tree-detective": "🔍",
  "conservation-hero": "🛡️",
  "ecosystem-expert": "🌍",
  "all-lessons": "🏆",
  "high-scorer": "⭐",
  "perfect-quiz": "💯",
} as const;

export type ClassroomBadge = keyof typeof CLASSROOM_BADGES;

const BADGE_KEYS = Object.keys(CLASSROOM_BADGES) as [
  ClassroomBadge,
  ...ClassroomBadge[],
];

export const MAX_STUDENTS = 60;
export const MAX_NAME_LENGTH = 60;
/** A classroom nobody has used for this long is deleted. */
export const UNUSED_DAYS = 180;

/** No 0/O or 1/I/L: codes are read from a whiteboard and typed by children. */
export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 6;
export const TEACHER_KEY_LENGTH = 16;

/** Accepts what people really type: lower case, spaces and hyphens. */
export const cleanCode = (value: string) =>
  value.toUpperCase().replace(/[^A-Z0-9]/g, "");

export const createClassroomSchema = z.object({
  name: z.string().trim().min(1).max(MAX_NAME_LENGTH),
});

export const joinClassroomSchema = z.object({ animal: z.enum(ANIMAL_KEYS) });

export const classroomProgressSchema = z.object({
  lessons: z
    .array(z.enum(CLASSROOM_LESSONS))
    .max(CLASSROOM_LESSONS.length)
    .transform((ids) => [...new Set(ids)]),
  badges: z
    .array(z.enum(BADGE_KEYS))
    .max(BADGE_KEYS.length)
    .transform((ids) => [...new Set(ids)]),
  points: z.number().int().min(0).max(100_000),
});

export type ClassroomProgress = z.infer<typeof classroomProgressSchema>;

export const classroomStudentSchema = z.object({
  id: z.string(),
  animal: z.enum(ANIMAL_KEYS),
  number: z.number(),
  lessons: z.array(z.string()),
  badges: z.array(z.string()),
  points: z.number(),
  lastActive: z.string(),
});

export const classroomViewSchema = z.object({
  code: z.string(),
  name: z.string(),
  role: z.enum(["teacher", "student"]),
  studentId: z.string().nullable(),
  students: z.array(classroomStudentSchema),
});

export type ClassroomView = z.infer<typeof classroomViewSchema>;

/** What this device remembers so it can open its classroom again. */
export const classroomAccessSchema = z.discriminatedUnion("role", [
  z.object({ role: z.literal("teacher"), code: z.string(), key: z.string() }),
  z.object({
    role: z.literal("student"),
    code: z.string(),
    key: z.string(),
    studentId: z.string(),
  }),
]);

export type ClassroomAccess = z.infer<typeof classroomAccessSchema>;
