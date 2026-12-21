// Função bzd-banco: conferência do banco para o fluxo "Conferir o banco" do GitHub, sem chave nova.
// Só aceita o token de identidade do próprio GitHub Actions (github.ts) e devolve só estrutura,
// lista de migrações e problemas de segurança (public.bzd_conferir_banco), nunca dados.
// O fluxo "Testar a IA" (testar-ia.yml) roda a leitura da IA num PDF real do app, sem gravar nada (testar-ia.ts).
import { createClient } from "npm:@supabase/supabase-js@2";
import { doGitHub } from "./github.ts";
import { testarIA } from "./testar-ia.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ erro: "Use POST" }, 405);
  const fluxo = await doGitHub(req.headers.get("authorization"));
  if (!fluxo) return json({ erro: "Não autorizado" }, 401);
  if (fluxo === "testar-ia.yml") return json(await testarIA(await req.json().catch(() => ({}))));
  const { data, error } = await db.rpc("bzd_conferir_banco");
  if (error) return json({ erro: "O banco não respondeu" }, 500);
  return json(data);
});
