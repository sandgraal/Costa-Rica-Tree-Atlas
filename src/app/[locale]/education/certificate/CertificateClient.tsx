"use client";

import { useState, useRef } from "react";
import { useTranslations } from "next-intl";
import { useLocale } from "next-intl";
import { Link } from "@i18n/navigation";
import {
  EducationProgressProvider,
  useEducationProgress,
  badgeName,
  badgeDescription,
} from "@/components/EducationProgress";

export default function CertificateClient() {
  return (
    <EducationProgressProvider>
      <CertificateContent />
    </EducationProgressProvider>
  );
}

function CertificateContent() {
  const t = useTranslations("certificate");
  const locale = useLocale();
  const { getBadges, totalPoints, completedLessons } = useEducationProgress();
  const [studentName, setStudentName] = useState("");
  const [showCertificate, setShowCertificate] = useState(false);
  const [downloadFailed, setDownloadFailed] = useState(false);
  const certificateRef = useRef<HTMLDivElement>(null);
  const badges = getBadges();
  const earnedBadges = badges.filter((b) => b.earned);

  const handlePrint = () => {
    window.print();
  };

  const handleDownload = async () => {
    if (!certificateRef.current) return;

    setDownloadFailed(false);
    try {
      // The original html2canvas throws on the lab()/oklch() colours Tailwind 4
      // produces, so this has to stay the fork that understands them.
      const html2canvas = (await import("html2canvas-pro")).default;
      const canvas = await html2canvas(certificateRef.current, {
        scale: 2,
        // Lay the copy out at desktop width, so a phone saves the same sheet.
        windowWidth: 1024,
        backgroundColor: "#ffffff",
      });

      const link = document.createElement("a");
      link.download = `certificate-${studentName.trim().replace(/\s+/g, "-").toLowerCase()}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } catch (error) {
      console.error("Certificate download failed:", error);
      setDownloadFailed(true);
    }
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString(locale, {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  if (completedLessons === 0) {
    return (
      <div className="text-center py-12">
        <div className="bg-card border border-border rounded-2xl p-8 max-w-md mx-auto">
          <div className="text-6xl mb-4">🎓</div>
          <p className="text-lg text-muted-foreground mb-6">
            {t("noProgress")}
          </p>

          <div className="bg-muted/50 rounded-xl p-4 mb-6 text-left">
            <h3 className="font-semibold mb-3">{t("requirements")}:</h3>
            <ul className="space-y-2 text-sm">
              <li className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-muted flex items-center justify-center text-xs">
                  1
                </span>
                {t("lessonsReq")}
              </li>
              <li className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-muted flex items-center justify-center text-xs">
                  2
                </span>
                {t("nameReq")}
              </li>
            </ul>
          </div>

          <Link
            href="/education/lessons"
            className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition-colors"
          >
            📚 {t("startLearning")}
          </Link>
        </div>
      </div>
    );
  }

  if (!showCertificate) {
    return (
      <div className="max-w-md mx-auto">
        <div className="bg-card border border-border rounded-2xl p-8">
          {/* Current Progress */}
          <div className="mb-8">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              <span>📊</span> {t("currentProgress")}
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-green-500/10 rounded-xl p-4 text-center">
                <div className="text-3xl font-bold text-green-600">
                  {completedLessons}/4
                </div>
                <div className="text-sm text-muted-foreground">
                  {t("lessonsCompleted")}
                </div>
              </div>
              <div className="bg-yellow-500/10 rounded-xl p-4 text-center">
                <div className="text-3xl font-bold text-yellow-600">
                  {totalPoints}
                </div>
                <div className="text-sm text-muted-foreground">
                  {t("points")}
                </div>
              </div>
            </div>

            {earnedBadges.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {earnedBadges.map((badge) => (
                  <span
                    key={badge.id}
                    className="px-3 py-1 bg-yellow-500/20 rounded-full text-sm flex items-center gap-1"
                    title={badgeDescription(badge, locale)}
                  >
                    {badge.icon} {badgeName(badge, locale)}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Name Input */}
          <div className="space-y-4">
            <label className="block">
              <span className="text-sm font-medium text-foreground">
                {t("enterName")}
              </span>
              <input
                type="text"
                value={studentName}
                onChange={(e) => {
                  setStudentName(e.target.value);
                }}
                placeholder={t("namePlaceholder")}
                className="mt-2 w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
            </label>

            <button
              onClick={() => {
                setShowCertificate(true);
              }}
              disabled={!studentName.trim()}
              className={`w-full py-3 rounded-xl font-semibold transition-colors ${
                studentName.trim()
                  ? "bg-primary text-primary-foreground hover:bg-primary/90"
                  : "bg-muted text-muted-foreground cursor-not-allowed"
              }`}
            >
              📜 {t("generateCertificate")}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Action Buttons */}
      <div className="flex flex-wrap justify-center gap-4 print:hidden">
        <button
          onClick={handleDownload}
          className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition-colors"
        >
          {t("downloadCertificate")}
        </button>
        <button
          onClick={handlePrint}
          className="inline-flex items-center gap-2 px-6 py-3 bg-secondary text-secondary-foreground rounded-xl hover:bg-secondary/90 transition-colors"
        >
          {t("printCertificate")}
        </button>
        <button
          onClick={() => {
            setShowCertificate(false);
            setDownloadFailed(false);
          }}
          className="inline-flex items-center gap-2 px-6 py-3 bg-muted text-foreground rounded-xl hover:bg-muted/80 transition-colors"
        >
          {t("newCertificate")}
        </button>
      </div>

      {downloadFailed && (
        <p
          role="alert"
          className="text-center text-sm text-red-600 dark:text-red-400 print:hidden"
        >
          {t("downloadError")}
        </p>
      )}

      {/* Certificate */}
      <div
        id="certificate-container"
        ref={certificateRef}
        className="bg-white mx-auto max-w-3xl md:aspect-[1.4/1] print:aspect-[1.4/1] rounded-lg shadow-2xl overflow-hidden print:shadow-none print:rounded-none"
      >
        <div className="h-full px-8 py-16 md:p-8 print:p-8 flex flex-col relative">
          {/* Decorative Border */}
          <div className="absolute inset-4 border-4 border-double border-green-700 rounded-lg pointer-events-none" />
          <div className="absolute inset-6 border-2 border-green-600 rounded-lg pointer-events-none" />

          {/* Corner Decorations */}
          <div className="absolute top-8 left-8 text-4xl">🌳</div>
          <div className="absolute top-8 right-8 text-4xl">🌿</div>
          <div className="absolute bottom-8 left-8 text-4xl">🍃</div>
          <div className="absolute bottom-8 right-8 text-4xl">🌲</div>

          {/* Content */}
          <div className="flex-1 flex flex-col items-center justify-center text-center z-10 px-12">
            {/* Header */}
            <div className="text-green-700 text-sm uppercase tracking-[0.3em] mb-2">
              {t("programName")}
            </div>
            <h1 className="text-3xl md:text-4xl font-serif font-bold text-green-800 mb-6">
              {t("certificateTitle")}
            </h1>

            {/* Certification Text */}
            <p className="text-gray-600 text-lg mb-2">{t("certifiedThat")}</p>
            <h2 className="text-2xl md:text-3xl font-bold text-gray-800 mb-2 font-serif border-b-2 border-green-600 pb-2 px-8">
              {studentName}
            </h2>
            <p className="text-gray-600 text-lg mb-6">{t("hasCompleted")}</p>

            {/* Stats */}
            <div className="flex items-center gap-8 mb-6">
              <div className="text-center">
                <div className="text-3xl font-bold text-green-700">
                  {completedLessons}/4
                </div>
                <div className="text-sm text-gray-500">
                  {t("lessonsCompleted")}
                </div>
              </div>
              <div className="text-4xl">🏆</div>
              <div className="text-center">
                <div className="text-3xl font-bold text-yellow-600">
                  {totalPoints}
                </div>
                <div className="text-sm text-gray-500">{t("points")}</div>
              </div>
            </div>

            {/* Badges */}
            {earnedBadges.length > 0 && (
              <div className="flex flex-wrap justify-center gap-2 mb-6">
                {earnedBadges.slice(0, 5).map((badge) => (
                  <span
                    key={badge.id}
                    className="text-2xl"
                    title={badgeName(badge, locale)}
                  >
                    {badge.icon}
                  </span>
                ))}
              </div>
            )}

            {/* Date */}
            <div className="text-gray-500 text-sm">
              {t("dateIssued")}: {formatDate(new Date())}
            </div>
          </div>

          {/* Footer */}
          <div className="text-center text-gray-400 text-xs">
            costaricatreeatlas.org
          </div>
        </div>
      </div>

      {/* Print Styles */}
      <style jsx global>{`
        @media print {
          @page {
            size: landscape;
            margin: 0.4in;
            @bottom-center {
              content: none;
            }
          }
          body * {
            visibility: hidden;
          }
          #certificate-container,
          #certificate-container * {
            visibility: visible;
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }
          #certificate-container {
            position: fixed;
            inset: 0;
            width: 100%;
            max-width: none;
            margin: auto;
          }
        }
      `}</style>
    </div>
  );
}
