import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../../../..");
const RECORDINGS_DIR = path.join(REPO_ROOT, "recordings");
const RAW_DIR = path.join(RECORDINGS_DIR, "raw");
const TMP_DIR = path.join(RECORDINGS_DIR, "tmp");

const CHAPTERS = [
  {
    slug: "01-platform-erp-and-school-onboarding",
    badge: "Chapter 01 • Platform ERP & School Setup",
    title: "Super Admin ERP, Onboarding & Branding Studio",
    subtitle:
      "Multi-tenant SaaS management, school approval & billing cycles, staff RBAC, amphitheaters, departments, Landing Page Builder & AI Support Studio.",
    flows: [
      { prefix: "01-", label: "01 · Super Admin Internal ERP & Scoped Team" },
      { prefix: "02-", label: "02 · School Onboarding, Validation, Levels, RBAC & Amphis" },
      { prefix: "03-", label: "03 · Departments, Landing Page Studio & AI Agent" },
    ],
  },
  {
    slug: "02-school-academics-and-daily-operations",
    badge: "Chapter 02 • Core School Academics & Operations",
    title: "Groups, Daily Attendance, Payouts, Staff Desk & Exams",
    subtitle:
      "Teacher setup, cohort cuts & 409 session conflict checks, expenses, student enrollment & wallet checkouts, Principal Desk tracking, teacher payouts, Coordinator RBAC & QCM exams.",
    flows: [
      { prefix: "04-", label: "04 · Teachers, Groups & Weekly Sessions (409 Guard)" },
      { prefix: "08-", label: "08 · School & Department Expenses Setup" },
      { prefix: "09-", label: "09 · Student Registration, 422 Gate, Wallet & Auto-Checkout" },
      { prefix: "10-", label: "10 · Daily Attendance, Monthly Payments & Stop Group" },
      { prefix: "11-", label: "11 · Group Cycle Teacher Payouts, 409 Guard, CSV & Void" },
      { prefix: "12-", label: "12 · Front Desk Quick Expenses & Coordinator RBAC" },
      { prefix: "13-", label: "13 · Online QCM Exam Lifecycle & Grading" },
      { prefix: "14-", label: "14 · Teacher Portal Walkthrough" },
    ],
  },
  {
    slug: "03-dawarat-library-and-elearn-portals",
    badge: "Chapter 03 • Specialized Portals",
    title: "Dawarat Seating, Bookstore Orders & E-Learn Studios",
    subtitle:
      "End-to-end Specialized Portals: interactive amphitheater seat booking & payouts, guest & admin bookstore orders + royalties, and courses, CoursePlayer, Miro Whiteboard & WebRTC.",
    flows: [
      { prefix: "05-", label: "05 · Dawarat Workshop & Venue Configuration" },
      { prefix: "15-", label: "15 · Dawarat Seat Map Booking, Presences & Payouts" },
      { prefix: "06-", label: "06 · Library Bookstore Products (School & Authors)" },
      { prefix: "16-", label: "16 · Public Guest Quick Cart, Admin Orders & Author Royalties" },
      { prefix: "07-", label: "07 · E-Learn Course Builder, Curriculum, Boards & Meetings" },
      { prefix: "17-", label: "17 · E-Learn Enrollments, CoursePlayer, Whiteboard & WebRTC" },
    ],
  },
  {
    slug: "04-financial-analytics-and-parent-portal",
    badge: "Chapter 04 • Analytics & Family Monitoring",
    title: "Financial Analytics, Double-Entry Ledger & Parent Portal",
    subtitle:
      "Executive financial charts, salary ERP, inscription fees, checkouts ledger CSV export, and Parent cross-school wallet top-up, child allocation & read-only monitoring.",
    flows: [
      { prefix: "18-", label: "18 · Financial Stats Graphs, ERP Hub & Ledger CSV" },
      { prefix: "19-", label: "19 · Parent Monitoring, Global Wallet & Allocations" },
    ],
  },
];

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function runFfmpeg(args) {
  execFileSync("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", ...args], {
    stdio: "inherit",
  });
}

function probeVideo(filePath) {
  const out = execFileSync(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration,size", "-of", "json", filePath],
    { encoding: "utf8" }
  );
  const parsed = JSON.parse(out);
  return {
    durationSec: Number(parsed?.format?.duration || 0),
    sizeBytes: Number(parsed?.format?.size || 0),
  };
}

function findRawWebm(prefix) {
  if (!fs.existsSync(RAW_DIR)) return null;
  const match = fs
    .readdirSync(RAW_DIR)
    .sort()
    .find((name) => name.startsWith(prefix) && name.endsWith(".webm"));
  return match ? path.join(RAW_DIR, match) : null;
}

async function renderTitleCards() {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const cardPaths = new Map();

    for (const ch of CHAPTERS) {
      const itemsHtml = ch.flows
        .map(
          (f) =>
            `<div style="display:flex;align-items:center;gap:12px;padding:12px 18px;border-radius:16px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);font-size:17px;color:#e2e8f0;font-weight:500;">${escapeHtml(f.label)}</div>`
        )
        .join("");

      const html = `<!doctype html>
<html>
<head><meta charset="utf-8" /></head>
<body style="margin:0;width:1440px;height:900px;background:radial-gradient(circle at 18% 20%,#1e3a8a 0%,#0b1120 55%,#020617 100%);font-family:system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#f8fafc;display:flex;align-items:center;justify-content:center;">
  <div style="width:1180px;padding:64px;border-radius:36px;background:rgba(15,23,42,0.72);border:1px solid rgba(148,163,184,0.22);box-shadow:0 32px 80px rgba(0,0,0,0.45);">
    <div style="display:inline-flex;align-items:center;gap:10px;padding:8px 18px;border-radius:999px;background:rgba(59,130,246,0.18);border:1px solid rgba(96,165,250,0.35);color:#93c5fd;font-size:16px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;margin-bottom:24px;">
      <span>NIRO.</span>
      <span style="opacity:0.5;">|</span>
      <span>${escapeHtml(ch.badge)}</span>
    </div>
    <h1 style="margin:0 0 18px 0;font-size:48px;line-height:1.15;font-weight:800;letter-spacing:-0.02em;color:#ffffff;">${escapeHtml(ch.title)}</h1>
    <p style="margin:0 0 36px 0;font-size:21px;line-height:1.5;color:#cbd5e1;max-width:960px;">${escapeHtml(ch.subtitle)}</p>
    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;">
      ${itemsHtml}
    </div>
  </div>
</body>
</html>`;

      await page.setContent(html, { waitUntil: "domcontentloaded" });
      const pngPath = path.join(TMP_DIR, `${ch.slug}-card.png`);
      await page.screenshot({ path: pngPath });

      const cardMp4 = path.join(TMP_DIR, `${ch.slug}-card.mp4`);
      runFfmpeg([
        "-loop",
        "1",
        "-i",
        pngPath,
        "-t",
        "2.5",
        "-vf",
        "fps=30,scale=1440:900,setsar=1",
        "-c:v",
        "libx264",
        "-preset",
        "fast",
        "-crf",
        "20",
        "-pix_fmt",
        "yuv420p",
        "-video_track_timescale",
        "90000",
        cardMp4,
      ]);
      cardPaths.set(ch.slug, cardMp4);
    }

    return cardPaths;
  } finally {
    await browser.close();
  }
}

async function main() {
  fs.mkdirSync(RECORDINGS_DIR, { recursive: true });
  fs.rmSync(TMP_DIR, { recursive: true, force: true });
  fs.mkdirSync(TMP_DIR, { recursive: true });

  const missing = [];
  for (const ch of CHAPTERS) {
    for (const f of ch.flows) {
      if (!findRawWebm(f.prefix)) missing.push(f.prefix);
    }
  }
  if (missing.length > 0) {
    throw new Error(`Missing raw flow recordings in ${RAW_DIR} for prefixes: ${missing.join(", ")}`);
  }

  console.log("Rendering chapter title cards...");
  const cardPaths = await renderTitleCards();

  const chapterOutputs = [];
  for (const ch of CHAPTERS) {
    console.log(`Transcoding segments for ${ch.slug}...`);
    const segmentFiles = [cardPaths.get(ch.slug)];

    for (const f of ch.flows) {
      const rawWebm = findRawWebm(f.prefix);
      const outSeg = path.join(TMP_DIR, `${path.basename(rawWebm, ".webm")}.mp4`);
      runFfmpeg([
        "-i",
        rawWebm,
        "-vf",
        "fps=30,scale=1440:900:force_original_aspect_ratio=decrease,pad=1440:900:(ow-iw)/2:(oh-ih)/2,setsar=1",
        "-c:v",
        "libx264",
        "-preset",
        "fast",
        "-crf",
        "22",
        "-pix_fmt",
        "yuv420p",
        "-video_track_timescale",
        "90000",
        "-an",
        outSeg,
      ]);
      segmentFiles.push(outSeg);
    }

    const concatListPath = path.join(TMP_DIR, `${ch.slug}-concat.txt`);
    fs.writeFileSync(
      concatListPath,
      segmentFiles.map((file) => `file '${file.replace(/'/g, "'\\''")}'`).join("\n"),
      "utf8"
    );

    const chapterMp4 = path.join(RECORDINGS_DIR, `${ch.slug}.mp4`);
    runFfmpeg([
      "-f",
      "concat",
      "-safe",
      "0",
      "-i",
      concatListPath,
      "-c",
      "copy",
      "-movflags",
      "+faststart",
      chapterMp4,
    ]);
    chapterOutputs.push(chapterMp4);
  }

  console.log("Stitching complete demo video...");
  const masterListPath = path.join(TMP_DIR, "master-concat.txt");
  fs.writeFileSync(
    masterListPath,
    chapterOutputs.map((file) => `file '${file.replace(/'/g, "'\\''")}'`).join("\n"),
    "utf8"
  );
  const masterMp4 = path.join(RECORDINGS_DIR, "niro-complete-demo.mp4");
  runFfmpeg([
    "-f",
    "concat",
    "-safe",
    "0",
    "-i",
    masterListPath,
    "-c",
    "copy",
    "-movflags",
    "+faststart",
    masterMp4,
  ]);

  fs.rmSync(TMP_DIR, { recursive: true, force: true });
  fs.rmSync(RAW_DIR, { recursive: true, force: true });

  console.log("\n=== Generated Recordings Summary ===");
  for (const file of [...chapterOutputs, masterMp4]) {
    const info = probeVideo(file);
    const mins = Math.floor(info.durationSec / 60);
    const secs = Math.round(info.durationSec % 60)
      .toString()
      .padStart(2, "0");
    const mb = (info.sizeBytes / (1024 * 1024)).toFixed(2);
    console.log(`${path.basename(file)} -> ${mins}m${secs}s (${info.durationSec.toFixed(1)}s), ${mb} MB`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
