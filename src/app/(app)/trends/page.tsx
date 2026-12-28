import { redirect } from "next/navigation";

// The Trends section was removed. This route now just redirects to Home so any
// old bookmarks or links land somewhere valid instead of 404ing.
export default function TrendsPage() {
  redirect("/home");
}
