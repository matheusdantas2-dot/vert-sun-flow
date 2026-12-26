// Endpoint público que informa se o cliente já foi contatado por WhatsApp.
// O chamador (n8n) precisa enviar o cabeçalho: Authorization: Bearer <token>
import { createFileRoute } from "@tanstack/react-router";
import { iguais, semAcesso, tokenNaoConfigurado, tokenRecebido } from "@/lib/n8nAuth";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const Route = createFileRoute("/api/public/cliente/$id/contato-whatsapp")({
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

        const { data: cliente, error: clienteError } = await supabaseAdmin
          .from("clientes")
          .select("id")
          .eq("id", id)
          .maybeSingle();

        if (clienteError) {
          return Response.json(
            { erro: "Não foi possível verificar o cliente.", detalhe: clienteError.message },
            { status: 500, headers: { "Cache-Control": "no-store" } },
          );
        }
        if (!cliente) {
          return Response.json(
            { erro: "Cliente não encontrado." },
            { status: 404, headers: { "Cache-Control": "no-store" } },
          );
        }

        const { data, error } = await supabaseAdmin
          .from("interacoes")
          .select("id")
          .eq("cliente_id", id)
          .eq("tipo", "whatsapp")
          .limit(1);

        if (error) {
          return Response.json(
            { erro: "Não foi possível verificar o contato por WhatsApp.", detalhe: error.message },
            { status: 500, headers: { "Cache-Control": "no-store" } },
          );
        }

        return Response.json(
          { contatado: (data?.length ?? 0) > 0 },
          { headers: { "Cache-Control": "no-store" } },
        );
      },
    },
  },
});
