import { handle } from "@/lib/server/router";
import { routes } from "@/lib/server/routes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type P = { params: Promise<{ path: string[] }> };
const run = async (req: Request, { params }: P) => handle(routes, req, (await params).path);

export { run as GET, run as POST, run as PUT, run as PATCH, run as DELETE };
