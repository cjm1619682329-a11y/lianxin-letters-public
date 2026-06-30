import { NextResponse } from "next/server";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = createSupabaseServerClient();
    const {
      data: { user },
      error
    } = await supabase.auth.getUser();

    if (error || !user?.email) {
      return NextResponse.json({ ok: false });
    }

    return NextResponse.json({
      ok: true,
      user: {
        id: user.id,
        email: user.email
      }
    });
  } catch {
    return NextResponse.json({ ok: false });
  }
}
