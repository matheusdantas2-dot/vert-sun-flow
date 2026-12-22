// Endpoint público que marca um evento como processado.
// O chamador (n8n) precisa enviar o cabeçalho: Authorization: Bearer <token>
import { createFileRoute } from "@tanstack/react-router";
import { iguais, semAcesso, tokenNaoConfigurado, tokenRecebido } from "@/lib/n8nAuth";

const NUMERO = /^[0-9]+$/;

export const Route = createFileRoute("/api/public/eventos/$id")({
  server: {
    handlers: {
      PATCH: async ({ params, request }) => {
        const esperado = process.env["N8N_API_TOKEN"];
        if (!esperado) return tokenNaoConfigurado();

        const recebido = tokenRecebido(request);
        if (!recebido || !iguais(recebido, esperado)) return semAcesso("Token inválido.");

        const id = params.id ?? "";
        if (!NUMERO.test(id)) {
          return Response.json(
            { erro: "Id de evento inválido." },
            { status: 400, headers: { "Cache-Control": "no-store" } },
          );
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const { data, error } = await supabaseAdmin
          .from("eventos")
          .update({ processado_em: new Date().toISOString() })
          .eq("id", Number(id))
          .is("processado_em", null)
          .select("id, tipo, entidade, entidade_id, processado_em");

        if (error) {
          return Response.json(
            { erro: "Não foi possível marcar o evento.", detalhe: error.message },
            { status: 500, headers: { "Cache-Control": "no-store" } },
          );
        }

        if (!data || data.length === 0) {
          return Response.json(
            { erro: "Evento não encontrado ou já processado." },
            { status: 404, headers: { "Cache-Control": "no-store" } },
          );
        }

        return Response.json(data[0], { headers: { "Cache-Control": "no-store" } });
      },
    },
  },
});
