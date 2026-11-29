import { getIntegrationState } from "@/lib/env";
import { singaporeTimestamp } from "@/lib/singapore-time";

export async function GET() {
  return Response.json({
    ok: true,
    service: "frontier-radar",
    integrations: getIntegrationState(),
    checkedAt: singaporeTimestamp(),
  });
}
