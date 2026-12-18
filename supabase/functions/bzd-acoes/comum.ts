// BZD – função "bzd-acoes": o que o atendimento e os avisos usam juntos (banco, permissões e datas de Brasília)
import { createClient } from 'jsr:@supabase/supabase-js@2';

export const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

// Quais setores cada perfil enxerga (null = tudo). Só o admin cria/edita; o responsável registra a evolução.
const VE: Record<string, string[] | null> = {
  producao: null,
  artistas: null,
  tecnica: ['Técnica'],
  banda: ['Direção musical', 'Banda'],
};
export const PDEF: Record<string, number> = { agenda: 2, lancar: 1, mural: 2, contatos: 1, checklist: 2, rider: 1, acoes: 1, mais: 0, equipe: 0 };
export async function permDe(u: any) {
  if (u.papel === 'admin') return { acoes: 3, setores: null };
  const { data: pf } = await sb.from('perfis').select('perm,setores').eq('chave', u.perfil || '').maybeSingle();
  const p: any = { ...PDEF, ...((pf && pf.perm) || {}), ...(u.perm || {}) };
  p.setores = pf ? (pf.setores || []) : (VE[u.perfil || ''] || []);
  return p;
}
export const hojeBR = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
export const somaDias = (iso: string, n: number) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
