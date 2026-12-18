import { database, owner, query } from "../../../lib/demo";
const cache = globalThis as typeof globalThis & {
  demo?: ReturnType<typeof database>;
};
export async function POST(req: Request) {
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !/^((127\.0\.0\.1|localhost)(:\d+)?)$/.test(
      req.headers.get("host") || "",
    ) ||
    req.headers.get("content-type") !== "application/json"
  )
    return Response.json({ error: "demo" }, { status: 403 });
  try {
    const { name, args } = await req.json();
    cache.demo ??= database("../..");
    return Response.json(await query(await cache.demo, owner, name, args));
  } catch (e) {
    console.error(e);
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
