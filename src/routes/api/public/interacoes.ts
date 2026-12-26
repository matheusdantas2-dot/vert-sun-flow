// Endpoint público que grava uma interação de cliente.
// O chamador (n8n) precisa enviar o cabeçalho: Authorization: Bearer <token>
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { iguais, semAcesso, tokenNaoConfigurado, tokenRecebido } from "@/lib/n8nAuth";

const interacaoSchema = z
  .object({
    cliente_id: z.string().uuid(),
    tipo: z.string().trim().min(1).max(50),
    titulo: z.string().trim().min(1).max(300),
    descricao: z.string().trim().max(5000).nullish(),
  })
  .strict();

export const Route = createFileRoute("/api/public/interacoes")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const esperado = process.env["N8N_API_TOKEN"];
        if (!esperado) return tokenNaoConfigurado();

        const recebido = tokenRecebido(request);
        if (!recebido || !iguais(recebido, esperado)) return semAcesso("Token inválido.");

        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return Response.json(
            { erro: "Corpo da requisição deve ser um JSON válido." },
            { status: 400, headers: { "Cache-Control": "no-store" } },
          );
        }

        const parsed = interacaoSchema.safeParse(body);
        if (!parsed.success) {
          return Response.json(
            { erro: "Dados inválidos. Envie cliente_id, tipo, titulo e descricao." },
            { status: 400, headers: { "Cache-Control": "no-store" } },
          );
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const { data: cliente, error: clienteError } = await supabaseAdmin
          .from("clientes")
          .select("id")
          .eq("id", parsed.data.cliente_id)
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
          .insert({
            cliente_id: parsed.data.cliente_id,
            tipo: parsed.data.tipo,
            titulo: parsed.data.titulo,
            descricao: parsed.data.descricao ?? null,
            data: new Date().toISOString(),
            usuario_id: null,
          })
          .select("id, cliente_id, tipo, titulo, descricao, data, created_at")
          .single();

        if (error) {
          return Response.json(
            { erro: "Não foi possível gravar a interação.", detalhe: error.message },
            { status: 500, headers: { "Cache-Control": "no-store" } },
          );
        }

        return Response.json(data, {
          status: 201,
          headers: { "Cache-Control": "no-store" },
        });
      },
    },
  },
});
