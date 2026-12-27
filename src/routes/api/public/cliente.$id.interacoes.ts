// Endpoint público que lista as interações mais recentes de um cliente.
// O chamador (n8n) precisa enviar o cabeçalho: Authorization: Bearer <token>
import { createFileRoute } from "@tanstack/react-router";
import { iguais, semAcesso, tokenNaoConfigurado, tokenRecebido } from "@/lib/n8nAuth";
import { limiteInteracoes, UUID } from "@/lib/publicAtendimento";

export const Route = createFileRoute("/api/public/cliente/$id/interacoes")({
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

        const url = new URL(request.url);
        const limite = limiteInteracoes(url.searchParams.get("limit"));
        if (limite === null) {
          return Response.json(
            { erro: "O parâmetro limit deve ser um número inteiro entre 1 e 100." },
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
          .select("tipo, titulo, descricao, data")
          .eq("cliente_id", id)
          .order("data", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(limite);

        if (error) {
          return Response.json(
            { erro: "Não foi possível ler as interações.", detalhe: error.message },
            { status: 500, headers: { "Cache-Control": "no-store" } },
          );
        }

        return Response.json(data ?? [], { headers: { "Cache-Control": "no-store" } });
      },
    },
  },
});
