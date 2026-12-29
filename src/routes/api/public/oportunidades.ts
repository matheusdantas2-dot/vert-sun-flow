// Consulta e criação de oportunidades para integrações externas autenticadas.
import { createFileRoute } from "@tanstack/react-router";
import { iguais, semAcesso, tokenNaoConfigurado, tokenRecebido } from "@/lib/n8nAuth";
import {
  encontrarEtapa,
  encontrarPipeline,
  etapaPerdida,
  ETAPA_INICIAL,
  PIPELINE_COMERCIAL,
  primeiraEtapa,
  type DestinoEtapa,
  type Pipeline,
} from "@/lib/pipelines";
import {
  CAMPOS_OPORTUNIDADE,
  criarOportunidadeSchema,
  oportunidadePublica,
  type OportunidadeRow,
} from "@/lib/publicOportunidades";
import { listarPipelinesServer } from "@/lib/publicOportunidades.server";

function erroInterno(mensagem: string, error: unknown) {
  return Response.json(
    { erro: mensagem, detalhe: error instanceof Error ? error.message : "Erro desconhecido" },
    { status: 500, headers: { "Cache-Control": "no-store" } },
  );
}

export const Route = createFileRoute("/api/public/oportunidades")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const esperado = process.env["N8N_API_TOKEN"];
        if (!esperado) return tokenNaoConfigurado();
        const recebido = tokenRecebido(request);
        if (!recebido || !iguais(recebido, esperado)) return semAcesso("Token inválido.");

        const url = new URL(request.url);
        const pipelineParam = url.searchParams.get("pipeline")?.trim() || "";
        const etapaParam = url.searchParams.get("etapa")?.trim() || "";
        if (pipelineParam.length > 100 || etapaParam.length > 100) {
          return Response.json(
            { erro: "Os filtros pipeline e etapa devem ter no máximo 100 caracteres." },
            { status: 400, headers: { "Cache-Control": "no-store" } },
          );
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        try {
          const pipelines = await listarPipelinesServer();
          const pipeline = pipelineParam ? encontrarPipeline(pipelines, pipelineParam) : null;
          if (pipelineParam && !pipeline) {
            return Response.json(
              { erro: "Pipeline não encontrada." },
              { status: 400, headers: { "Cache-Control": "no-store" } },
            );
          }

          let destinos: DestinoEtapa[] = [];
          if (etapaParam) {
            destinos = (pipeline ? [pipeline] : pipelines).flatMap((item) => {
              const etapa = encontrarEtapa(item, etapaParam);
              return etapa ? [{ pipeline: item, etapa }] : [];
            });
            if (destinos.length === 0) {
              return Response.json(
                { erro: "Etapa não encontrada na pipeline informada." },
                { status: 400, headers: { "Cache-Control": "no-store" } },
              );
            }
          }

          let query = supabaseAdmin
            .from("cards_pipeline")
            .select(CAMPOS_OPORTUNIDADE)
            .order("created_at", { ascending: false });
          if (pipeline) query = query.eq("pipeline_id", pipeline.id);
          if (destinos.length > 0) query = query.in("etapa_id", destinos.map((destino) => destino.etapa.id));

          const { data, error } = await query.limit(1000);
          if (error) throw error;
          return Response.json(
            ((data ?? []) as OportunidadeRow[]).map((row) => oportunidadePublica(row, pipelines)),
            { headers: { "Cache-Control": "no-store" } },
          );
        } catch (error) {
          return erroInterno("Não foi possível listar as oportunidades.", error);
        }
      },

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

        const parsed = criarOportunidadeSchema.safeParse(body);
        if (!parsed.success) {
          return Response.json(
            { erro: "Dados inválidos. Envie cliente_id e, opcionalmente, pipeline, etapa, valores e origem." },
            { status: 400, headers: { "Cache-Control": "no-store" } },
          );
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        try {
          const { data: cliente, error: clienteError } = await supabaseAdmin
            .from("clientes")
            .select("id")
            .eq("id", parsed.data.cliente_id)
            .maybeSingle();
          if (clienteError) throw clienteError;
          if (!cliente) {
            return Response.json(
              { erro: "Cliente não encontrado." },
              { status: 404, headers: { "Cache-Control": "no-store" } },
            );
          }

          const pipelines = await listarPipelinesServer();
          const pipeline = parsed.data.pipeline
            ? encontrarPipeline(pipelines, parsed.data.pipeline)
            : encontrarPipeline(pipelines, PIPELINE_COMERCIAL);
          if (!pipeline) {
            return Response.json(
              { erro: "Pipeline não encontrada." },
              { status: 400, headers: { "Cache-Control": "no-store" } },
            );
          }

          const etapa = parsed.data.etapa
            ? encontrarEtapa(pipeline, parsed.data.etapa)
            : parsed.data.pipeline
              ? primeiraEtapa(pipeline)
              : encontrarEtapa(pipeline, ETAPA_INICIAL) ?? primeiraEtapa(pipeline);
          if (!etapa) {
            return Response.json(
              { erro: "Etapa não encontrada na pipeline informada." },
              { status: 400, headers: { "Cache-Control": "no-store" } },
            );
          }
          if (etapaPerdida(etapa) && !parsed.data.motivo_perda) {
            return Response.json(
              { erro: "Informe motivo_perda para criar uma oportunidade em Perdido." },
              { status: 400, headers: { "Cache-Control": "no-store" } },
            );
          }

          const { data, error } = await supabaseAdmin
            .from("cards_pipeline")
            .insert({
              cliente_id: parsed.data.cliente_id,
              pipeline_id: pipeline.id,
              etapa_id: etapa.id,
              valor_estimado: parsed.data.valor_estimado ?? 0,
              potencia_kwp: parsed.data.potencia_kwp ?? 0,
              consultor_id: parsed.data.consultor_id ?? null,
              origem: parsed.data.origem ?? "prospeccao",
              motivo_perda: etapaPerdida(etapa) ? parsed.data.motivo_perda ?? null : null,
            })
            .select(CAMPOS_OPORTUNIDADE)
            .single();
          if (error) throw error;

          return Response.json(oportunidadePublica(data as OportunidadeRow, pipelines), {
            status: 201,
            headers: { "Cache-Control": "no-store" },
          });
        } catch (error) {
          return erroInterno("Não foi possível criar a oportunidade.", error);
        }
      },
    },
  },
});
