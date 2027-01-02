"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  EducationProgressProvider,
  useEducationProgress,
} from "@/components/EducationProgress";
import {
  accessStorage,
  errorText,
  joinClassroom,
  loadClassroom,
  sendClassroomProgress,
  createClassroom,
} from "@/lib/classroom/client";
import {
  ANIMAL_KEYS,
  CLASSROOM_ANIMALS,
  cleanCode,
  CODE_LENGTH,
  MAX_NAME_LENGTH,
  UNUSED_DAYS,
  type ClassroomAccess,
  type ClassroomAnimal,
  type ClassroomView,
} from "@/lib/classroom/shared";
import { ClassroomBoard } from "./ClassroomBoard";

/** Left by the earlier version, which kept typed student names on the device. */
const OLD_KEYS = [
  "costa-rica-tree-atlas-classroom",
  "costa-rica-tree-atlas-student",
];

const TEACHER_REFRESH_MS = 15_000;
const STUDENT_REFRESH_MS = 60_000;

const INPUT =
  "mt-1 w-full px-4 py-3 rounded-xl border border-border bg-background";
const PRIMARY =
  "w-full py-3 bg-primary text-primary-foreground rounded-xl font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50";

export default function ClassroomClient() {
  return (
    <EducationProgressProvider>
      <ClassroomContent />
    </EducationProgressProvider>
  );
}

type Mode = "loading" | "select" | "create" | "join" | "reopen" | "classroom";

function ClassroomContent() {
  const t = useTranslations("classroom");
  const { getBadges, progress, totalPoints } = useEducationProgress();
  const [mode, setMode] = useState<Mode>("loading");
  const [access, setAccess] = useState<ClassroomAccess | null>(null);
  const [view, setView] = useState<ClassroomView | null>(null);
  const [stale, setStale] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [key, setKey] = useState("");
  const [animal, setAnimal] = useState<ClassroomAnimal | null>(null);

  const open = useCallback((next: ClassroomAccess) => {
    accessStorage.set(next);
    setAccess(next);
    setView(null);
    setStale(false);
    setError("");
    setMode("classroom");
  }, []);

  const close = useCallback((message = "") => {
    accessStorage.clear();
    setAccess(null);
    setView(null);
    setKey("");
    setError(message);
    setMode("select");
  }, []);

  useEffect(() => {
    for (const old of OLD_KEYS) localStorage.removeItem(old);
    const saved = accessStorage.get();
    if (saved) open(saved);
    else setMode("select");
  }, [open]);

  const refresh = useCallback(async () => {
    if (!access) return;
    const result = await loadClassroom(access.code, access.key);
    // The classroom may have been closed while the answer was on its way.
    if (accessStorage.get()?.key !== access.key) return;
    if (result.ok) {
      setView(result.data);
      setStale(false);
    } else if (result.error === "not_found" || result.error === "not_allowed") {
      close(t("closedElsewhere"));
    } else {
      setStale(true);
    }
  }, [access, close, t]);

  // Keep the list fresh while the page is on screen.
  useEffect(() => {
    if (!access) return;
    const tick = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    tick();
    const timer = setInterval(
      tick,
      access.role === "teacher" ? TEACHER_REFRESH_MS : STUDENT_REFRESH_MS
    );
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [access, refresh]);

  const go = (next: Mode) => {
    setError("");
    setMode(next);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (mode === "create") {
        const result = await createClassroom(name);
        if (!result.ok) return setError(t(errorText(result.error)));
        open({ role: "teacher", ...result.data });
      } else if (mode === "join" && animal) {
        const result = await joinClassroom(cleanCode(code), animal);
        if (!result.ok) return setError(t(errorText(result.error)));
        const next: ClassroomAccess = { role: "student", ...result.data };
        accessStorage.set(next);
        // Lessons finished before joining count too.
        await sendClassroomProgress({
          lessons: Object.values(progress)
            .filter((p) => p.completed)
            .map((p) => p.lessonId),
          badges: getBadges()
            .filter((b) => b.earned)
            .map((b) => b.id),
          points: totalPoints,
        });
        open(next);
      } else if (mode === "reopen") {
        const next = { code: cleanCode(code), key: cleanCode(key) };
        const result = await loadClassroom(next.code, next.key);
        if (!result.ok) return setError(t(errorText(result.error)));
        open({ role: "teacher", ...next });
      }
    } finally {
      setBusy(false);
    }
  };

  if (mode === "classroom" && access && view) {
    return (
      <ClassroomBoard
        access={access}
        view={view}
        stale={stale}
        onChanged={refresh}
        onClose={close}
      />
    );
  }

  if (mode === "loading" || mode === "classroom") {
    return (
      <div className="text-center space-y-4">
        <p role="status" className="text-muted-foreground">
          {stale ? t("errorUnavailable") : t("loading")}
        </p>
      </div>
    );
  }

  const message = error && (
    <p role="alert" className="text-red-600 dark:text-red-400 text-sm">
      {error}
    </p>
  );

  if (mode === "select") {
    return (
      <div className="max-w-2xl mx-auto space-y-6 text-center">
        {message}
        <div className="grid md:grid-cols-2 gap-6">
          {(
            [
              ["create", "👩‍🏫", "teacherMode", "createClassroom"],
              ["join", "🎒", "studentMode", "joinClassroom"],
            ] as const
          ).map(([next, icon, title, text]) => (
            <button
              key={next}
              type="button"
              onClick={() => go(next)}
              className="bg-card border-2 border-border rounded-2xl p-8 text-center hover:border-primary transition-colors group"
            >
              <span className="block text-5xl mb-4" aria-hidden="true">
                {icon}
              </span>
              <span className="block text-xl font-bold mb-2 group-hover:text-primary transition-colors">
                {t(title)}
              </span>
              <span className="block text-muted-foreground text-sm">
                {t(text)}
              </span>
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => go("reopen")}
          className="text-sm text-primary underline"
        >
          {t("reopenClassroom")}
        </button>
        <p className="text-sm text-muted-foreground">
          {t("privacyNote", { days: UNUSED_DAYS })}
        </p>
      </div>
    );
  }

  const codeReady = cleanCode(code).length === CODE_LENGTH;
  const ready =
    mode === "create"
      ? name.trim() !== ""
      : mode === "join"
        ? codeReady && animal !== null
        : codeReady && cleanCode(key) !== "";

  return (
    <div className="max-w-md mx-auto">
      <button
        type="button"
        onClick={() => go("select")}
        className="text-sm text-muted-foreground hover:text-primary mb-6 inline-flex items-center"
      >
        {t("back")}
      </button>

      <form
        onSubmit={(event) => void submit(event)}
        className="bg-card border border-border rounded-2xl p-6 md:p-8 space-y-5"
      >
        <h2 className="text-xl font-bold text-center">
          {mode === "create"
            ? t("createClassroom")
            : mode === "join"
              ? t("joinClassroom")
              : t("reopenClassroom")}
        </h2>

        {mode === "create" ? (
          <label className="block">
            <span className="text-sm font-medium">{t("classroomName")}</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("placeholderClassroomName")}
              maxLength={MAX_NAME_LENGTH}
              autoComplete="off"
              className={INPUT}
            />
            <span className="block mt-1 text-xs text-muted-foreground">
              {t("classroomNameHint")}
            </span>
          </label>
        ) : (
          <label className="block">
            <span className="text-sm font-medium">{t("classroomCode")}</span>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={12}
              className={`${INPUT} text-center text-2xl font-mono tracking-wider`}
            />
          </label>
        )}

        {mode === "reopen" && (
          <label className="block">
            <span className="text-sm font-medium">{t("teacherKey")}</span>
            <input
              type="text"
              value={key}
              onChange={(e) => setKey(e.target.value.toUpperCase())}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={40}
              className={`${INPUT} text-center font-mono tracking-wider`}
            />
          </label>
        )}

        {mode === "join" && (
          <fieldset>
            <legend className="text-sm font-medium">{t("pickAnimal")}</legend>
            <p className="text-xs text-muted-foreground mb-3">
              {t("pickAnimalHint")}
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {ANIMAL_KEYS.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={animal === option}
                  onClick={() => setAnimal(option)}
                  className={`rounded-xl border-2 p-2 text-center transition-colors ${
                    animal === option
                      ? "border-primary bg-primary/10"
                      : "border-border hover:border-primary/50"
                  }`}
                >
                  <span className="block text-3xl" aria-hidden="true">
                    {/* eslint-disable-next-line security/detect-object-injection -- key from a fixed list */}
                    {CLASSROOM_ANIMALS[option]}
                  </span>
                  <span className="block text-xs break-words">
                    {t(`animals.${option}`)}
                  </span>
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {message}

        <button type="submit" disabled={!ready || busy} className={PRIMARY}>
          {busy
            ? t("working")
            : mode === "create"
              ? t("create")
              : mode === "join"
                ? t("join")
                : t("open")}
        </button>
      </form>
    </div>
  );
}
