import { requireActiveUser } from "@/lib/auth";
import { getLeaderVerses } from "@/lib/verses";
import { addLeaderVerseAction } from "@/lib/actions/verses";
import { VerseList } from "@/components/VerseList";
import { VerseManager } from "@/components/VerseManager";

export default async function VersePage() {
  const user = await requireActiveUser();

  // --- RS: manage the verses for the hall's CGLs ---
  if (user.role === "ADMIN") {
    const verses = await getLeaderVerses(user);
    return (
      <section className="space-y-4">
        <div>
          <h1 className="text-xl font-bold text-flock-800">Memory Verses</h1>
          <p className="text-sm text-muted">
            Set the verses for your CGLs to memorize.
          </p>
        </div>
        <VerseManager
          verses={verses}
          addAction={addLeaderVerseAction}
          emptyText="No verses for your CGLs yet."
        />
      </section>
    );
  }

  // --- CGL: memorize the RS's verses ---
  const leaderVerses = await getLeaderVerses(user);

  return (
    <section className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-flock-800">Memory Verses</h1>
        <p className="text-sm text-muted">From your RS — memorize these.</p>
      </div>
      <VerseList
        verses={leaderVerses}
        emptyText="Your RS hasn't set any verses yet."
      />
    </section>
  );
}
