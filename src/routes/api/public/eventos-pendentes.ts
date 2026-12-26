// Endpoint público que devolve os eventos ainda não processados.
// O chamador (n8n) precisa enviar o cabeçalho: Authorization: Bearer <token>
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { iguais, semAcesso, tokenNaoConfigurado, tokenRecebido } from "@/lib/n8nAuth";
import { ORIGENS_LEAD } from "@/lib/publicClientes";

const origemSchema = z.enum(ORIGENS_LEAD);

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
        const tipos = [
          ...new Set(
            (url.searchParams.get("tipo") ?? "")
              .split(",")
              .map((tipo) => tipo.trim())
              .filter(Boolean),
          ),
        ];
        if (tipos.length > 20 || tipos.some((tipo) => tipo.length > 100)) {
          return Response.json(
            { erro: "A lista de tipos é inválida." },
            { status: 400, headers: { "Cache-Control": "no-store" } },
          );
        }

        const origemParam = url.searchParams.get("excluir_origem")?.trim();
        let excluirOrigem: string | undefined;
        if (origemParam) {
          const origem = origemSchema.safeParse(origemParam);
          if (!origem.success) {
            return Response.json(
              { erro: "Origem inválida para exclusão." },
              { status: 400, headers: { "Cache-Control": "no-store" } },
            );
          }
          excluirOrigem = origem.data;
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        let consulta = supabaseAdmin
          .from("eventos")
          .select("id, tipo, entidade, entidade_id, payload, criado_em, processado_em, tentativas")
          .is("processado_em", null);

        if (tipos.length > 0) consulta = consulta.in("tipo", tipos);
        if (excluirOrigem) {
          consulta = consulta.or(
            `payload->>origem.is.null,payload->>origem.neq.${excluirOrigem}`,
          );
        }

        const { data, error } = await consulta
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
