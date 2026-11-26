import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const createUserSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  role: z.enum(["admin", "member"]),
  temporaryPassword: z.string().min(8),
});

const patchUserSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("toggle_active"),
    userId: z.string().uuid(),
    isActive: z.boolean(),
  }),
  z.object({
    action: z.literal("reset_password"),
    userId: z.string().uuid(),
    temporaryPassword: z.string().min(8),
  }),
]);

async function requireActiveAdmin() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user: caller },
  } = await supabase.auth.getUser();

  if (!caller) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }

  const { data: callerProfile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", caller.id)
    .single();

  if (!callerProfile || callerProfile.role !== "admin" || !callerProfile.is_active) {
    return {
      error: NextResponse.json({ error: "Forbidden: admin required" }, { status: 403 }),
    };
  }

  return { caller };
}

/**
 * Server-only Admin user management routes (create, toggle active, reset password, delete).
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = createUserSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid user payload", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  if (process.env.NEXT_PUBLIC_DATA_MODE !== "supabase") {
    return NextResponse.json({
      mode: "mock",
      user: {
        id: `mock-${Date.now()}`,
        name: parsed.data.name,
        email: parsed.data.email,
        role: parsed.data.role,
        isActive: true,
        mustChangePassword: true,
      },
    });
  }

  const auth = await requireActiveAdmin();
  if (auth.error) return auth.error;

  const adminClient = createSupabaseAdminClient();
  const { data: created, error: createError } = await adminClient.auth.admin.createUser({
    email: parsed.data.email,
    password: parsed.data.temporaryPassword,
    email_confirm: true,
    user_metadata: { name: parsed.data.name },
  });

  if (createError || !created.user) {
    return NextResponse.json(
      { error: createError?.message ?? "Failed to create auth user" },
      { status: 400 }
    );
  }

  const { error: profileError } = await adminClient.from("profiles").insert({
    id: created.user.id,
    name: parsed.data.name,
    email: parsed.data.email.toLowerCase(),
    role: parsed.data.role,
    is_active: true,
    must_change_password: true,
  });

  if (profileError) {
    await adminClient.auth.admin.deleteUser(created.user.id);
    return NextResponse.json({ error: profileError.message }, { status: 500 });
  }

  await adminClient.from("audit_log").insert({
    actor_id: auth.caller.id,
    action: "user.create",
    target_id: created.user.id,
    metadata: { email: parsed.data.email, role: parsed.data.role },
  });

  return NextResponse.json({
    mode: "supabase",
    user: {
      id: created.user.id,
      name: parsed.data.name,
      email: parsed.data.email.toLowerCase(),
      role: parsed.data.role,
      isActive: true,
      mustChangePassword: true,
    },
  });
}

export async function PATCH(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = patchUserSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  if (process.env.NEXT_PUBLIC_DATA_MODE !== "supabase") {
    return NextResponse.json({ mode: "mock", ok: true });
  }

  const auth = await requireActiveAdmin();
  if (auth.error) return auth.error;

  const adminClient = createSupabaseAdminClient();

  if (parsed.data.action === "toggle_active") {
    if (parsed.data.userId === auth.caller.id) {
      return NextResponse.json(
        { error: "Cannot deactivate your own admin account" },
        { status: 400 }
      );
    }

    const { error } = await adminClient
      .from("profiles")
      .update({ is_active: parsed.data.isActive, updated_at: new Date().toISOString() })
      .eq("id", parsed.data.userId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!parsed.data.isActive) {
      await adminClient.auth.admin.signOut(parsed.data.userId, "global").catch(() => null);
    }

    await adminClient.from("audit_log").insert({
      actor_id: auth.caller.id,
      action: parsed.data.isActive ? "user.activate" : "user.deactivate",
      target_id: parsed.data.userId,
    });

    return NextResponse.json({ ok: true });
  }

  // reset_password
  const { error: pwErr } = await adminClient.auth.admin.updateUserById(
    parsed.data.userId,
    { password: parsed.data.temporaryPassword }
  );
  if (pwErr) {
    return NextResponse.json({ error: pwErr.message }, { status: 400 });
  }

  const { error: profErr } = await adminClient
    .from("profiles")
    .update({ must_change_password: true, updated_at: new Date().toISOString() })
    .eq("id", parsed.data.userId);

  if (profErr) {
    return NextResponse.json({ error: profErr.message }, { status: 500 });
  }

  await adminClient.from("audit_log").insert({
    actor_id: auth.caller.id,
    action: "user.reset_password",
    target_id: parsed.data.userId,
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("userId");

  if (!userId) {
    return NextResponse.json({ error: "userId is required" }, { status: 400 });
  }

  if (process.env.NEXT_PUBLIC_DATA_MODE !== "supabase") {
    return NextResponse.json({ mode: "mock", ok: true });
  }

  const auth = await requireActiveAdmin();
  if (auth.error) return auth.error;

  if (userId === auth.caller.id) {
    return NextResponse.json(
      { error: "Cannot delete your own admin account" },
      { status: 400 }
    );
  }

  const adminClient = createSupabaseAdminClient();
  const { error } = await adminClient.auth.admin.deleteUser(userId);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await adminClient.from("audit_log").insert({
    actor_id: auth.caller.id,
    action: "user.delete",
    target_id: userId,
  });

  return NextResponse.json({ ok: true });
}
