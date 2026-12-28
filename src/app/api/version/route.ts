export const dynamic = "force-static";
/** Which build is live, so a page left open can tell that it is an older one. */
export const GET = () => Response.json({ v: process.env.VERCEL_GIT_COMMIT_SHA || "" });
