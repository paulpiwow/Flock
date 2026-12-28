/*
 * Start fresh: delete every student (role MEMBER) on ALL halls — their app row,
 * their Supabase login, and (by cascade) their attendance, care notes, prayer
 * requests, push subscriptions and weekly notes. KEEPS RSs, CGLs, groups,
 * verses, weeks and hall settings (name + join code).
 *
 * Run this BEFORE adding the new name-only roster on the People screen: it
 * removes ALL student records, including any name-only ones already added.
 *
 * Usage:
 *   node scripts/reset-students.js            # DRY RUN (shows counts, deletes nothing)
 *   node scripts/reset-students.js --confirm  # actually delete
 *
 * The --confirm pass needs SUPABASE_SERVICE_ROLE_KEY in your local .env so it
 * can remove logins (otherwise a former student could sign back in as a pending
 * CGL). The dry run needs only DATABASE_URL.
 */
const fs = require("fs");
fs.readFileSync(".env", "utf8").split(/\r?\n/).forEach((l) => {
  const m = l.match(/^([A-Z_]+)=(.*)$/);
  if (m) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
});
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

function supabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  const { createClient } = require("@supabase/supabase-js");
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function main() {
  const confirm = process.argv.includes("--confirm");

  const students = await prisma.user.findMany({
    where: { role: "MEMBER" },
    select: { id: true, email: true, hallId: true },
  });
  const studentIds = students.map((s) => s.id);
  const withLogin = students.filter((s) => s.email);

  // Per-hall breakdown for the report.
  const halls = await prisma.hall.findMany({ select: { id: true, name: true } });
  const nameById = Object.fromEntries(halls.map((h) => [h.id, h.name]));
  const perHall = {};
  for (const s of students) {
    const key = s.hallId ? nameById[s.hallId] ?? s.hallId : "(no hall)";
    perHall[key] = (perHall[key] ?? 0) + 1;
  }

  const counts = {
    students: students.length,
    withLogin: withLogin.length,
    attendance: await prisma.attendanceRecord.count({
      where: { studentId: { in: studentIds } },
    }),
    careNotes: await prisma.careNote.count({
      where: { studentId: { in: studentIds } },
    }),
    prayerRequests: await prisma.prayerRequest.count({
      where: { authorId: { in: studentIds } },
    }),
    pushSubs: await prisma.pushSubscription.count({
      where: { userId: { in: studentIds } },
    }),
  };

  console.log("Students to remove (role MEMBER), all halls:");
  for (const [h, n] of Object.entries(perHall)) {
    console.log(`  ${String(h).padEnd(12)} ${n}`);
  }
  console.log("\nRecords that cascade-delete with them:");
  for (const [k, v] of Object.entries(counts)) {
    console.log(`  ${k.padEnd(16)} ${v}`);
  }

  if (!confirm) {
    console.log("\nDRY RUN — nothing deleted. Re-run with --confirm to delete.");
    return;
  }
  if (studentIds.length === 0) {
    console.log("\nNo students to delete.");
    return;
  }

  // 1) Delete Supabase logins so former students can't sign back in.
  const admin = supabaseAdmin();
  if (!admin) {
    console.error(
      "\nSUPABASE_SERVICE_ROLE_KEY not set — can't remove logins. Aborting so\n" +
        "former students can't sign back in. Add it to .env and re-run.",
    );
    process.exit(1);
  }
  let deletedLogins = 0;
  for (const s of withLogin) {
    const { error } = await admin.auth.admin.deleteUser(s.id);
    if (!error) deletedLogins++;
  }
  console.log(`\nDeleted ${deletedLogins}/${withLogin.length} Supabase logins.`);

  // 2) Delete the app rows; related records cascade via onDelete: Cascade.
  const res = await prisma.user.deleteMany({ where: { role: "MEMBER" } });
  console.log(`Deleted ${res.count} student records. Fresh start ready.`);
}

main()
  .catch((e) => {
    console.error(e.message);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
