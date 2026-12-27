// Endpoint público que transfere um cliente para atendimento humano.
// O chamador (n8n) precisa enviar o cabeçalho: Authorization: Bearer <token>
import { createFileRoute } from "@tanstack/react-router";
import { iguais, semAcesso, tokenNaoConfigurado, tokenRecebido } from "@/lib/n8nAuth";
import { handoffSchema, UUID } from "@/lib/publicAtendimento";

export const Route = createFileRoute("/api/public/cliente/$id/handoff")({
  server: {
    handlers: {
      POST: async ({ params, request }) => {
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

        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return Response.json(
            { erro: "Corpo da requisição deve ser um JSON válido." },
            { status: 400, headers: { "Cache-Control": "no-store" } },
          );
        }

        const parsed = handoffSchema.safeParse(body);
        if (!parsed.success) {
          return Response.json(
            { erro: "Dados inválidos. Envie somente o campo motivo, com um texto não vazio." },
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

        const agora = new Date().toISOString();
        const { data: interacao, error: interacaoError } = await supabaseAdmin
          .from("interacoes")
          .insert({
            cliente_id: id,
            tipo: "handoff",
            titulo: "Atendimento humano solicitado",
            descricao: parsed.data.motivo,
            data: agora,
            usuario_id: null,
          })
          .select("id, cliente_id, tipo, titulo, descricao, data, created_at")
          .single();

        if (interacaoError) {
          return Response.json(
            { erro: "Não foi possível gravar a interação de handoff.", detalhe: interacaoError.message },
            { status: 500, headers: { "Cache-Control": "no-store" } },
          );
        }

        const { error: atualizacaoError } = await supabaseAdmin
          .from("clientes")
          .update({ aguardando_atendimento_humano: true, updated_at: agora })
          .eq("id", id);

        if (atualizacaoError) {
          return Response.json(
            {
              erro: "A interação foi gravada, mas não foi possível marcar o cliente para atendimento humano.",
              detalhe: atualizacaoError.message,
            },
            { status: 500, headers: { "Cache-Control": "no-store" } },
          );
        }

        return Response.json(
          {
            cliente_id: id,
            aguardando_atendimento_humano: true,
            interacao,
          },
          { status: 201, headers: { "Cache-Control": "no-store" } },
        );
      },
    },
  },
});
