// Endpoint público que registra o opt-out de um cliente.
// O chamador (n8n) precisa enviar o cabeçalho: Authorization: Bearer <token>
import { createFileRoute } from "@tanstack/react-router";
import { iguais, semAcesso, tokenNaoConfigurado, tokenRecebido } from "@/lib/n8nAuth";
import { UUID } from "@/lib/publicAtendimento";

export const Route = createFileRoute("/api/public/cliente/$id/opt-out")({
  server: {
    handlers: {
      PATCH: async ({ params, request }) => {
        const esperado = process.env["N8N_API_TOKEN"];
        if (!esperado) return tokenNaoConfigurado();

        const recebido = tokenRecebido(request);
        if (!recebido || !iguais(recebido, esperado)) return semAcesso("Token inválido.");

        const id = params.id ?? "";
        if (!UUID.test(id)) {
          return Response.json(
            { erro: "Id de cliente inválido." },
            { status: 400, headers: { "Cache-Control": "no-store" } },
          );
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const agora = new Date().toISOString();

        const { data, error } = await supabaseAdmin
          .from("clientes")
          .update({ opt_out: true, opt_out_em: agora, updated_at: agora })
          .eq("id", id)
          .select("id, opt_out, opt_out_em")
          .maybeSingle();

        if (error) {
          return Response.json(
            { erro: "Não foi possível registrar o opt-out.", detalhe: error.message },
            { status: 500, headers: { "Cache-Control": "no-store" } },
          );
        }
        if (!data) {
          return Response.json(
            { erro: "Cliente não encontrado." },
            { status: 404, headers: { "Cache-Control": "no-store" } },
          );
        }

        return Response.json(data, { headers: { "Cache-Control": "no-store" } });
      },
    },
  },
});
