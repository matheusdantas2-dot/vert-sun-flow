// Endpoint público que devolve um cliente pelo id.
// O chamador (n8n) precisa enviar o cabeçalho: Authorization: Bearer <token>
import { createFileRoute } from "@tanstack/react-router";
import { iguais, semAcesso, tokenNaoConfigurado, tokenRecebido } from "@/lib/n8nAuth";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const Route = createFileRoute("/api/public/cliente/$id")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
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

        const { data, error } = await supabaseAdmin
          .from("clientes")
          .select("id, nome, telefone, whatsapp, opt_out, consentimento_whatsapp")
          .eq("id", id)
          .maybeSingle();

        if (error) {
          return Response.json(
            { erro: "Não foi possível ler o cliente.", detalhe: error.message },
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
