// Endpoint público que devolve os eventos ainda não processados.
// O chamador (n8n) precisa enviar o cabeçalho: Authorization: Bearer <token>
import { createFileRoute } from "@tanstack/react-router";
import { iguais, semAcesso, tokenNaoConfigurado, tokenRecebido } from "@/lib/n8nAuth";

export const Route = createFileRoute("/api/public/eventos-pendentes")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const esperado = process.env["N8N_API_TOKEN"];
        if (!esperado) return tokenNaoConfigurado();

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
