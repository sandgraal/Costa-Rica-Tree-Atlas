"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@i18n/navigation";
import {
  deleteClassroom,
  errorText,
  removeStudent,
  type Result,
} from "@/lib/classroom/client";
import {
  CLASSROOM_ANIMALS,
  CLASSROOM_BADGES,
  CLASSROOM_LESSONS,
  type ClassroomAccess,
  type ClassroomBadge,
  type ClassroomView,
} from "@/lib/classroom/shared";

type Student = ClassroomView["students"][number];

interface ClassroomBoardProps {
  access: ClassroomAccess;
  view: ClassroomView;
  /** The last refresh failed, so the list may be out of date. */
  stale: boolean;
  onChanged: () => Promise<void>;
  onClose: () => void;
}

const MEDALS = ["🥇", "🥈", "🥉"];

/** Groups of four are easier to copy by hand. */
const inGroups = (key: string) => key.replace(/(.{4})(?=.)/g, "$1-");

export function ClassroomBoard({
  access,
  view,
  stale,
  onChanged,
  onClose,
}: ClassroomBoardProps) {
  const t = useTranslations("classroom");
  const [copied, setCopied] = useState(false);
  const [keyShown, setKeyShown] = useState(false);
  const [error, setError] = useState("");
  const isTeacher = access.role === "teacher";
  const me = view.students.find((s) => s.id === view.studentId);

  const nickname = (s: Student) => `${t(`animals.${s.animal}`)} ${s.number}`;

  const run = async (
    question: string,
    action: () => Promise<Result<unknown>>,
    after: () => void | Promise<void>
  ) => {
    if (!window.confirm(question)) return;
    setError("");
    const result = await action();
    if (result.ok) await after();
    else setError(t(errorText(result.error)));
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(view.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // The code is on screen and can be copied by hand.
    }
  };

  const lastActive = (iso: string) => {
    const midnight = (date: Date) => new Date(date).setHours(0, 0, 0, 0);
    const days = Math.round(
      (midnight(new Date()) - midnight(new Date(iso))) / 86_400_000
    );
    if (days <= 0) return t("today");
    return days === 1 ? t("yesterday") : t("daysAgo", { n: days });
  };

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-blue-500/10 to-purple-500/10 rounded-2xl p-6 border border-border space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold break-words">{view.name}</h2>
            <p className="text-muted-foreground">
              {t("students", { count: view.students.length })}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="bg-background rounded-xl px-4 py-2 border border-border">
              <div className="text-xs text-muted-foreground">
                {t("classroomCode")}
              </div>
              <div className="text-2xl font-mono font-bold tracking-wider">
                {view.code}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void copyCode()}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition-colors text-sm"
            >
              {copied ? t("copied") : t("copyCode")}
            </button>
          </div>
        </div>

        {isTeacher && (
          <div className="text-sm space-y-2">
            <button
              type="button"
              aria-expanded={keyShown}
              onClick={() => setKeyShown(!keyShown)}
              className="text-primary underline"
            >
              {keyShown ? t("hideKey") : t("showKey")}
            </button>
            {keyShown && (
              <p className="font-mono text-lg tracking-wider break-all">
                {inGroups(access.key)}
              </p>
            )}
            <p className="text-muted-foreground">{t("keyHint")}</p>
          </div>
        )}

        {me && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-lg font-semibold">
                <span aria-hidden="true">{CLASSROOM_ANIMALS[me.animal]} </span>
                {t("youAre", { nickname: nickname(me) })}
              </p>
              <p className="text-sm text-muted-foreground">{t("youAreHint")}</p>
            </div>
            <Link
              href="/education/lessons"
              className="px-4 py-2 bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition-colors text-center text-sm"
            >
              {t("goToLessons")}
            </Link>
          </div>
        )}
      </div>

      {(error || stale) && (
        <p
          role="alert"
          className="text-sm text-center text-red-600 dark:text-red-400"
        >
          {error || t("notUpdating")}
        </p>
      )}

      <section className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="px-6 py-4 bg-gradient-to-r from-yellow-500/10 to-orange-500/10 border-b border-border">
          <h3 className="text-xl font-bold">
            <span aria-hidden="true">🏆 </span>
            {t("leaderboard")}
          </h3>
          {isTeacher && view.students.length > 0 && (
            <p className="text-sm text-muted-foreground">{t("whoIsWho")}</p>
          )}
        </div>

        {view.students.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-medium">{t("noStudents")}</p>
            <p className="text-sm text-muted-foreground mt-2">
              {t("inviteStudents", { code: view.code })}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-border text-sm text-muted-foreground">
                  {(
                    [
                      "rank",
                      "nickname",
                      "points",
                      "lessons",
                      "badges",
                      "lastActive",
                    ] as const
                  ).map((column) => (
                    <th
                      key={column}
                      scope="col"
                      className="px-4 py-3 font-medium"
                    >
                      {t(column)}
                    </th>
                  ))}
                  {isTeacher && <td />}
                </tr>
              </thead>
              <tbody>
                {view.students.map((student, index) => (
                  <tr
                    key={student.id}
                    className={`border-b border-border last:border-0 ${
                      student.id === me?.id ? "bg-primary/5 font-medium" : ""
                    }`}
                  >
                    <td className="px-4 py-3">
                      {MEDALS.at(index) ?? index + 1}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span aria-hidden="true">
                        {CLASSROOM_ANIMALS[student.animal]}{" "}
                      </span>
                      {nickname(student)}
                      {student.id === me?.id && ` ${t("you")}`}
                    </td>
                    <td className="px-4 py-3">{student.points}</td>
                    <td className="px-4 py-3">
                      {student.lessons.length}/{CLASSROOM_LESSONS.length}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {student.badges
                        .map((id) => CLASSROOM_BADGES[id as ClassroomBadge])
                        .join(" ")}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-muted-foreground">
                      {lastActive(student.lastActive)}
                    </td>
                    {isTeacher && (
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          aria-label={t("removeStudent", {
                            nickname: nickname(student),
                          })}
                          onClick={() =>
                            void run(
                              t("confirmRemove", {
                                nickname: nickname(student),
                              }),
                              () =>
                                removeStudent(
                                  access.code,
                                  access.key,
                                  student.id
                                ),
                              onChanged
                            )
                          }
                          className="px-2 text-red-600 dark:text-red-400"
                        >
                          ✕
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="flex flex-wrap justify-center gap-6 text-sm">
        {access.role === "teacher" ? (
          <>
            <button
              type="button"
              onClick={() => {
                if (window.confirm(t("confirmClose"))) onClose();
              }}
              className="text-muted-foreground hover:text-primary"
            >
              {t("closeClassroom")}
            </button>
            <button
              type="button"
              onClick={() =>
                void run(
                  t("confirmDelete"),
                  () => deleteClassroom(access.code, access.key),
                  onClose
                )
              }
              className="text-red-600 dark:text-red-400"
            >
              {t("deleteClassroom")}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() =>
              void run(
                t("confirmLeave"),
                () => removeStudent(access.code, access.key, access.studentId),
                onClose
              )
            }
            className="text-red-600 dark:text-red-400"
          >
            {t("leaveClassroom")}
          </button>
        )}
      </div>
    </div>
  );
}
