// Move uma oportunidade entre etapas usando somente etapa_id e pipeline_id.
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { iguais, semAcesso, tokenNaoConfigurado, tokenRecebido } from "@/lib/n8nAuth";
import {
  destinoAutomatico,
  encontrarEtapa,
  encontrarPipeline,
  etapaPerdida,
  normalizarNome,
  PIPELINE_COMERCIAL,
  type DestinoEtapa,
} from "@/lib/pipelines";
import {
  CAMPOS_OPORTUNIDADE,
  moverOportunidadeSchema,
  oportunidadePublica,
  type OportunidadeRow,
} from "@/lib/publicOportunidades";
import { listarPipelinesServer } from "@/lib/publicOportunidades.server";

export const Route = createFileRoute("/api/public/oportunidade/etapa")({
  server: {
    handlers: {
      PATCH: async ({ request, params }) => {
        const esperado = process.env["N8N_API_TOKEN"];
        if (!esperado) return tokenNaoConfigurado();
        const recebido = tokenRecebido(request);
        if (!recebido || !iguais(recebido, esperado)) return semAcesso("Token inválido.");
        if (!z.string().uuid().safeParse(params.id).success) {
          return Response.json(
            { erro: "ID da oportunidade inválido." },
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
        const parsed = moverOportunidadeSchema.safeParse(body);
        if (!parsed.success) {
          return Response.json(
            { erro: "Dados inválidos. Envie etapa e, opcionalmente, pipeline e motivo_perda." },
            { status: 400, headers: { "Cache-Control": "no-store" } },
          );
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        try {
          const { data: atual, error: atualError } = await supabaseAdmin
            .from("cards_pipeline")
            .select("id, pipeline_id, etapa_id")
            .eq("id", params.id)
            .maybeSingle();
          if (atualError) throw atualError;
          if (!atual) {
            return Response.json(
              { erro: "Oportunidade não encontrada." },
              { status: 404, headers: { "Cache-Control": "no-store" } },
            );
          }

          const pipelines = await listarPipelinesServer();
          let destino: DestinoEtapa | null = null;

          if (parsed.data.pipeline) {
            const pipeline = encontrarPipeline(pipelines, parsed.data.pipeline);
            const etapa = pipeline ? encontrarEtapa(pipeline, parsed.data.etapa) : null;
            if (pipeline && etapa) destino = { pipeline, etapa };
          } else {
            const pipelineAtual = atual.pipeline_id
              ? pipelines.find((pipeline) => pipeline.id === atual.pipeline_id) ?? null
              : null;
            const etapaAtual = pipelineAtual ? encontrarEtapa(pipelineAtual, parsed.data.etapa) : null;
            if (pipelineAtual && etapaAtual) destino = { pipeline: pipelineAtual, etapa: etapaAtual };

            if (!destino) {
              const candidatos = pipelines.flatMap((pipeline) => {
                const etapa = encontrarEtapa(pipeline, parsed.data.etapa);
                return etapa ? [{ pipeline, etapa }] : [];
              });
              if (candidatos.length === 1) {
                destino = candidatos[0] ?? null;
              } else if (candidatos.length > 1 && normalizarNome(parsed.data.etapa) === "perdido") {
                destino =
                  candidatos.find(
                    (candidato) =>
                      normalizarNome(candidato.pipeline.nome) === normalizarNome(PIPELINE_COMERCIAL) &&
                      etapaPerdida(candidato.etapa),
                  ) ?? null;
              }
            }
          }

          if (!destino) {
            return Response.json(
              { erro: "Etapa não encontrada. Informe a pipeline quando o código existir em mais de uma pipeline." },
              { status: 400, headers: { "Cache-Control": "no-store" } },
            );
          }
          if (etapaPerdida(destino.etapa) && !parsed.data.motivo_perda) {
            return Response.json(
              { erro: "Informe motivo_perda para mover a oportunidade para Perdido." },
              { status: 400, headers: { "Cache-Control": "no-store" } },
            );
          }

          const destinoFinal = destinoAutomatico(pipelines, destino);
          const { data, error } = await supabaseAdmin
            .from("cards_pipeline")
            .update({
              pipeline_id: destinoFinal.pipeline.id,
              etapa_id: destinoFinal.etapa.id,
              motivo_perda: etapaPerdida(destinoFinal.etapa) ? parsed.data.motivo_perda ?? null : null,
            })
            .eq("id", params.id)
            .select(CAMPOS_OPORTUNIDADE)
            .single();
          if (error) throw error;

          return Response.json(oportunidadePublica(data as OportunidadeRow, pipelines), {
            headers: { "Cache-Control": "no-store" },
          });
        } catch (error) {
          return Response.json(
            {
              erro: "Não foi possível mover a oportunidade.",
              detalhe: error instanceof Error ? error.message : "Erro desconhecido",
            },
            { status: 500, headers: { "Cache-Control": "no-store" } },
          );
        }
      },
    },
  },
});
