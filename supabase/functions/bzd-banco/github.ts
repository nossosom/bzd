// Quem pode pedir a conferência do banco: só o fluxo "Conferir o banco" do repositório nossosom/bzd, no ramo main.
// O GitHub Actions entrega a cada execução um token de identidade assinado pelo próprio GitHub (OIDC),
// que vale minutos e diz de qual repositório, fluxo e ramo veio. Nenhuma chave guardada em lugar nenhum.
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "npm:jose@5";

export const EMISSOR = "https://token.actions.githubusercontent.com";
export const PUBLICO = "bzd-conferir-banco";
const REPO = "nossosom/bzd";
const REPO_ID = "1462222012"; // id fixo do repositório: vale mesmo se alguém criar outro com o mesmo nome
const FLUXO = REPO + "/.github/workflows/conferir-banco.yml@refs/heads/main";

const chaves = createRemoteJWKSet(new URL(EMISSOR + "/.well-known/jwks"));

// Confere o conteúdo do token já com a assinatura conferida; devolve o motivo da recusa ou null.
export function recusa(c: JWTPayload & Record<string, unknown>): string | null {
  if (c.repository !== REPO || String(c.repository_id) !== REPO_ID) return "repositório";
  if (c.ref !== "refs/heads/main") return "ramo";
  if (c.job_workflow_ref !== FLUXO && c.workflow_ref !== FLUXO) return "fluxo";
  if (c.event_name === "pull_request" || c.event_name === "pull_request_target") return "evento";
  return null;
}

export async function doGitHub(auth: string | null): Promise<boolean> {
  const t = (auth || "").replace(/^Bearer\s+/i, "");
  if (!t) return false;
  try {
    const { payload } = await jwtVerify(t, chaves, { issuer: EMISSOR, audience: PUBLICO });
    return recusa(payload as JWTPayload & Record<string, unknown>) === null;
  } catch (_) {
    return false;
  }
}
