"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { VIEW_COOKIE, allowedViews, isView, requireSession } from "@/lib/session";

/** Troca a visão (Angra / Paraty / Ambas). Só vale se a sessão permitir. */
export async function setView(view: string): Promise<{ success: boolean; error?: string }> {
  const session = await requireSession();
  if (!isView(view) || !allowedViews(session).includes(view)) {
    return { success: false, error: "Visão não permitida para esta sessão" };
  }
  (await cookies()).set(VIEW_COOKIE, view, {
    httpOnly: true,
    sameSite: "strict",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 7,
  });
  revalidatePath("/", "layout");
  return { success: true };
}
