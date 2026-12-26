// Consultas privilegiadas usadas somente depois da autenticação do endpoint público.
import {
  CLIENTE_CAMPOS,
  telefoneCorresponde,
  telefonePadraoBusca,
  type ClientePublico,
  type NovoClientePublico,
} from "./publicClientes";

type ResultadoCliente = {
  cliente: ClientePublico | null;
  erro: string | null;
};

export async function buscarClientePorTelefone(normalizado: string): Promise<ResultadoCliente> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const padrao = telefonePadraoBusca(normalizado);

  const { data, error } = await supabaseAdmin
    .from("clientes")
    .select(CLIENTE_CAMPOS)
    .or(`telefone.ilike.${padrao},whatsapp.ilike.${padrao}`)
    .order("created_at", { ascending: true })
    .limit(100);

  if (error) return { cliente: null, erro: error.message };

  const candidatos = (data ?? []) as ClientePublico[];
  const cliente = candidatos.find(
    (item) =>
      telefoneCorresponde(item.telefone, normalizado) ||
      telefoneCorresponde(item.whatsapp, normalizado),
  );

  return { cliente: cliente ?? null, erro: null };
}

export async function criarClientePublico(input: NovoClientePublico): Promise<ResultadoCliente> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const { data, error } = await supabaseAdmin
    .from("clientes")
    .insert(input)
    .select(CLIENTE_CAMPOS)
    .single();

  if (error) return { cliente: null, erro: error.message };
  return { cliente: data as ClientePublico, erro: null };
}
