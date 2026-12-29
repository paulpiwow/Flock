/*
 * Yearly reset: clear a year's people and activity so the app is ready for a new
 * cohort — but KEEP the RSs, the halls, and their join codes.
 *
 * DELETES (all halls):
 *   - every student (MEMBER) and CGL (LEADER), and the CGLs' Supabase logins
 *   - all groups (new ones auto-create when you approve next year's CGLs)
 *   - all attendance, weeks, care notes, prayer requests, push subscriptions,
 *     weekly notes, and the CGLs' group memory verses
 * KEEPS:
 *   - RSs (ADMIN) and their logins
 *   - halls + join codes
 *   - the RS's leader memory verses (RS -> CGL) and hall resource links
 *
 * After this runs: RSs are still logged in. They set/confirm the join code, then
 * next year's CGLs sign up + get approved (each gets a fresh group), and the RS
 * rebuilds the roster by name. Weeks restart at "Week 1" automatically.
 *
 * Usage:
 *   node scripts/reset-year.js            # DRY RUN (shows counts, deletes nothing)
 *   node scripts/reset-year.js --confirm  # actually delete
 *
 * The --confirm pass needs SUPABASE_SERVICE_ROLE_KEY in your local .env so it can
 * remove the CGL logins (otherwise a former CGL could sign back in as pending).
 * The dry run needs only DATABASE_URL.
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

  // Everyone except the RSs.
  const wiped = await prisma.user.findMany({
    where: { role: { in: ["MEMBER", "LEADER"] } },
    select: { id: true, email: true, role: true },
  });
  const cglLogins = wiped.filter((u) => u.role === "LEADER" && u.email);

  const counts = {
    students: wiped.filter((u) => u.role === "MEMBER").length,
    cgls: wiped.filter((u) => u.role === "LEADER").length,
    cglLogins: cglLogins.length,
    groups: await prisma.group.count(),
    attendance: await prisma.attendanceRecord.count(),
    weeks: await prisma.week.count(),
    careNotes: await prisma.careNote.count(),
    prayerRequests: await prisma.prayerRequest.count(),
    pushSubs: await prisma.pushSubscription.count({
      where: { user: { role: { not: "ADMIN" } } },
    }),
    groupVerses: await prisma.memoryVerse.count({ where: { audience: "GROUP" } }),
  };

  const keep = {
    rss: await prisma.user.count({ where: { role: "ADMIN" } }),
    halls: await prisma.hall.count(),
    leaderVerses: await prisma.memoryVerse.count({ where: { audience: "LEADERS" } }),
    resources: await prisma.resource.count(),
  };

  console.log("Yearly reset — would DELETE (all halls):");
  for (const [k, v] of Object.entries(counts)) console.log(`  ${k.padEnd(16)} ${v}`);
  console.log("\nWould KEEP:");
  for (const [k, v] of Object.entries(keep)) console.log(`  ${k.padEnd(16)} ${v}`);

  if (!confirm) {
    console.log("\nDRY RUN — nothing deleted. Re-run with --confirm to delete.");
    return;
  }
  if (wiped.length === 0) {
    console.log("\nNo students or CGLs to delete.");
    return;
  }

  // 1) Remove the CGL logins so former CGLs can't sign back in as pending.
  const admin = supabaseAdmin();
  if (!admin) {
    console.error(
      "\nSUPABASE_SERVICE_ROLE_KEY not set — can't remove CGL logins. Aborting so\n" +
        "former CGLs can't sign back in. Add it to .env and re-run.",
    );
    process.exit(1);
  }
  let deletedLogins = 0;
  for (const u of cglLogins) {
    const { error } = await admin.auth.admin.deleteUser(u.id);
    if (!error) deletedLogins++;
  }
  console.log(`\nDeleted ${deletedLogins}/${cglLogins.length} CGL logins.`);

  // 2) Delete the data in FK-safe order; RSs, halls, codes, leader verses and
  //    resources are untouched.
  await prisma.$transaction([
    prisma.memoryVerse.deleteMany({ where: { audience: "GROUP" } }),
    prisma.careNote.deleteMany({}),
    prisma.attendanceRecord.deleteMany({}),
    prisma.prayerRequest.deleteMany({}),
    prisma.weeklyNote.deleteMany({}),
    prisma.week.deleteMany({}),
    prisma.pushSubscription.deleteMany({ where: { user: { role: { not: "ADMIN" } } } }),
    prisma.user.updateMany({ where: { groupId: { not: null } }, data: { groupId: null } }),
    prisma.group.deleteMany({}),
    prisma.user.deleteMany({ where: { role: { in: ["MEMBER", "LEADER"] } } }),
  ]);

  console.log(
    `Deleted ${counts.students} students + ${counts.cgls} CGLs and last year's` +
      " data. RSs, halls and codes kept. Fresh year ready.",
  );
}

main()
  .catch((e) => {
    console.error(e.message);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
