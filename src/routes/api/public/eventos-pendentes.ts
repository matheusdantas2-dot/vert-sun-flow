// Endpoint público que devolve os eventos ainda não processados.
// O chamador (n8n) precisa enviar o cabeçalho: Authorization: Bearer <token>
import { createFileRoute } from "@tanstack/react-router";

const TOKEN_ENV = "N8N_API_TOKEN";

function semAcesso(mensagem: string) {
  return Response.json({ erro: mensagem }, { status: 401, headers: { "Cache-Control": "no-store" } });
}

// Comparação em tempo constante, sem depender de bibliotecas Node.
function iguais(a: string, b: string) {
  const encoder = new TextEncoder();
  const ba = encoder.encode(a);
  const bb = encoder.encode(b);
  if (ba.length !== bb.length) return false;
  let dif = 0;
  for (let i = 0; i < ba.length; i++) dif |= ba[i]! ^ bb[i]!;
  return dif === 0;
}

function tokenRecebido(request: Request) {
  const aut = request.headers.get("authorization") || "";
  if (aut.toLowerCase().startsWith("bearer ")) return aut.slice(7).trim();
  const chave = request.headers.get("x-api-key");
  return chave ? chave.trim() : "";
}

export const Route = createFileRoute("/api/public/eventos-pendentes")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const esperado = process.env[TOKEN_ENV];
        if (!esperado) {
          return Response.json(
            { erro: "Token de acesso ainda não configurado no projeto." },
            { status: 503, headers: { "Cache-Control": "no-store" } },
          );
        }

        const recebido = tokenRecebido(request);
        if (!recebido || !iguais(recebido, esperado)) return semAcesso("Token inválido.");

        const url = new URL(request.url);
        const limiteParam = Number.parseInt(url.searchParams.get("limit") ?? "20", 10);
        const limite = Number.isFinite(limiteParam) ? Math.min(Math.max(limiteParam, 1), 100) : 20;

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const { data, error } = await supabaseAdmin
          .from("eventos")
          .select("id, tipo, entidade, entidade_id, payload, criado_em, processado_em, tentativas")
          .is("processado_em", null)
          .order("id", { ascending: true })
          .limit(limite);

        if (error) {
          return Response.json(
            { erro: "Não foi possível ler os eventos.", detalhe: error.message },
            { status: 500, headers: { "Cache-Control": "no-store" } },
          );
        }

        return Response.json(data ?? [], { headers: { "Cache-Control": "no-store" } });
      },
    },
  },
});
