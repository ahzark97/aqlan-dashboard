import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { PROPERTY_COOKIE } from "@/lib/properties";

// Back to someone's first property, when the one this browser had open is gone.
// It only forgets a choice, so a link from elsewhere can do no harm.
export async function GET() {
  (await cookies()).delete(PROPERTY_COOKIE);
  redirect("/");
}
