// Quem pode pedir a conferência do banco (supabase/functions/bzd-banco/github.ts): só o fluxo certo, do repositório certo, no main.
import { assertEquals } from "jsr:@std/assert@1";
import { recusa } from "../supabase/functions/bzd-banco/github.ts";

const certo = {
  repository: "nossosom/bzd", repository_id: "1462222012", ref: "refs/heads/main", event_name: "schedule",
  job_workflow_ref: "nossosom/bzd/.github/workflows/conferir-banco.yml@refs/heads/main",
};

Deno.test("aceita o fluxo Conferir o banco no main", () => assertEquals(recusa({ ...certo }), null));
Deno.test("recusa outro repositório, mesmo com o mesmo nome", () => {
  assertEquals(recusa({ ...certo, repository: "outro/bzd" }), "repositório");
  assertEquals(recusa({ ...certo, repository_id: "1" }), "repositório");
});
Deno.test("recusa outro ramo", () => assertEquals(recusa({ ...certo, ref: "refs/heads/teste" }), "ramo"));
Deno.test("recusa outro fluxo", () => assertEquals(recusa({ ...certo, job_workflow_ref: "nossosom/bzd/.github/workflows/testes.yml@refs/heads/main" }), "fluxo"));
Deno.test("recusa pull request", () => assertEquals(recusa({ ...certo, event_name: "pull_request" }), "evento"));
Deno.test("aceita o fluxo Testar a IA no main só quando é ele que pede", () => {
  const ia = { ...certo, job_workflow_ref: "nossosom/bzd/.github/workflows/testar-ia.yml@refs/heads/main" };
  assertEquals(recusa(ia, "testar-ia.yml"), null);
  assertEquals(recusa(ia), "fluxo");
  assertEquals(recusa({ ...ia, ref: "refs/heads/x" }, "testar-ia.yml"), "ramo");
});
