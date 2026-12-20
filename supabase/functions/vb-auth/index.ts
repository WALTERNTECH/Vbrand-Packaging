// vb-auth — emailed 6-digit codes for V Brand: verify a new account, sign in without a password, reset a password.
// Codes go out through the shop's own email account (Admin → Settings → Email). Called before sign-in, so it
// does its own checks: codes are hashed, expire in 10 minutes, allow 5 tries, and are rate-limited per address.
import { cors, db, emailReady, json, layout, loadConfig, sendEmail } from "../_shared/vb.ts";

const TTL_MIN = 10;
const MAX_TRIES = 5;

const hash = async (email: string, code: string) => {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${email}:${code}:vb`));
  return Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, "0")).join("");
};
const sixDigits = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");
const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

async function findUser(email: string) {
  const { data } = await db.rpc("vb_auth_user_by_email", { p_email: email });
  return (data as { id: string; confirmed: boolean } [] | null)?.[0] ?? null;
}

async function checkCode(email: string, purpose: string, code: string) {
  const { data: row } = await db.from("vb_email_codes").select("*").eq("email", email).eq("purpose", purpose).is("used_at", null)
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!row || new Date(row.expires_at).getTime() < Date.now()) throw new Error("That code has expired. Send a new one.");
  if (row.attempts >= MAX_TRIES) throw new Error("Too many wrong tries. Send a new code.");
  if (row.code_hash !== (await hash(email, code.replace(/\D/g, "")))) {
    await db.from("vb_email_codes").update({ attempts: row.attempts + 1 }).eq("id", row.id);
    const left = MAX_TRIES - row.attempts - 1;
    throw new Error(left > 0 ? `That code isn't right. ${left} ${left === 1 ? "try" : "tries"} left.` : "Too many wrong tries. Send a new code.");
  }
  await db.from("vb_email_codes").update({ used_at: new Date().toISOString() }).eq("id", row.id);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const action = new URL(req.url).searchParams.get("action") || "";
  try {
    const body = await req.json().catch(() => ({}));
    const email = String(body.email || "").trim().toLowerCase();
    if (!validEmail(email)) return json({ error: "Enter a valid email address" }, 400);
    const { settings, secure } = await loadConfig();
    const brand = settings?.business_name || "V Brand Packaging";

    if (action === "send_code") {
      const purpose = String(body.purpose || "");
      if (!["signup", "signin", "reset"].includes(purpose)) return json({ error: "Bad request" }, 400);
      // No mailbox set up yet: tell the site to fall back to the normal password flow.
      if (!emailReady(secure)) return json({ ok: true, delivered: false, reason: "email_not_set_up" });

      const user = await findUser(email);
      if (purpose === "signup" && user?.confirmed) return json({ error: "That email already has an account. Sign in instead.", exists: true }, 409);
      if (purpose !== "signup" && !user) return json({ error: "There's no account with that email yet. Create one instead.", missing: true }, 404);

      const { data: recent } = await db.from("vb_email_codes").select("created_at").eq("email", email)
        .gte("created_at", new Date(Date.now() - 3600_000).toISOString()).order("created_at", { ascending: false });
      if (recent?.length && Date.now() - new Date(recent[0].created_at).getTime() < 45_000) return json({ error: "Wait a few seconds before asking for another code." }, 429);
      if ((recent?.length || 0) >= 6) return json({ error: "Too many codes for this email. Try again in an hour." }, 429);

      const code = sixDigits();
      const { data: saved } = await db.from("vb_email_codes").insert({ email, purpose, code_hash: await hash(email, code), expires_at: new Date(Date.now() + TTL_MIN * 60_000).toISOString() }).select("id").single();
      const what = purpose === "signup" ? "confirm your email" : purpose === "reset" ? "reset your password" : "sign in";
      const html = layout({
        brand,
        title: `Your ${brand} code`,
        intro: `Use this code to ${what}. It works for ${TTL_MIN} minutes.`,
        body: `<div style="font-size:34px;font-weight:700;letter-spacing:10px;color:#191919;background:#f3efff;border:1px dashed #731eff;border-radius:14px;padding:18px 0;text-align:center">${code}</div>
               <p style="margin:16px 0 0;font-size:13px;color:#8a93ab">If you didn't ask for this, you can ignore this email. Nobody can use your account without the code.</p>`,
      });
      const r = await sendEmail({ kind: `code_${purpose}`, to: [email], subject: `${code} is your ${brand} code`, html, secure, replyTo: settings?.support_email || null });
      const failed = r.find((x) => x.status === "failed");
      if (failed) {
        // Let them try again straight away; the reason is in Admin → Emails.
        if (saved?.id) await db.from("vb_email_codes").delete().eq("id", saved.id);
        console.error("[vb-auth] send failed", failed.error);
        return json({ error: "We couldn't send the email right now. Try again in a minute." }, 502);
      }
      return json({ ok: true, delivered: true, minutes: TTL_MIN });
    }

    if (action === "verify_signup") {
      await checkCode(email, "signup", String(body.code || ""));
      const password = String(body.password || "");
      if (password.length < 6) return json({ error: "Password needs at least 6 characters" }, 400);
      const meta = { app: "vbrand", full_name: String(body.full_name || "").trim(), phone: String(body.phone || "").trim(), business_name: String(body.business_name || "").trim() };
      const existing = await findUser(email);
      if (existing?.confirmed) return json({ error: "That email already has an account. Sign in instead.", exists: true }, 409);
      if (existing) {
        // A half-finished sign-up from before: confirm it now with the new details.
        const { error } = await db.auth.admin.updateUserById(existing.id, { password, email_confirm: true, user_metadata: meta });
        if (error) throw error;
      } else {
        const { error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: meta });
        if (error) throw error;
      }
      return json({ ok: true });
    }

    if (action === "verify_signin") {
      await checkCode(email, "signin", String(body.code || ""));
      const { data, error } = await db.auth.admin.generateLink({ type: "magiclink", email });
      if (error || !data?.properties?.hashed_token) throw error || new Error("Couldn't sign you in");
      return json({ ok: true, token_hash: data.properties.hashed_token });
    }

    if (action === "verify_reset") {
      await checkCode(email, "reset", String(body.code || ""));
      const password = String(body.password || "");
      if (password.length < 6) return json({ error: "Password needs at least 6 characters" }, 400);
      const user = await findUser(email);
      if (!user) return json({ error: "No account with that email" }, 404);
      const { error } = await db.auth.admin.updateUserById(user.id, { password, email_confirm: true });
      if (error) throw error;
      return json({ ok: true });
    }

    return json({ error: "Unknown action" }, 404);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return json({ error: msg }, /code|tries|expired|Password/.test(msg) ? 400 : 500);
  }
});
