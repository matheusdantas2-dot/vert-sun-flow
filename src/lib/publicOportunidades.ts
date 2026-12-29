import { z } from "zod";
import { diasEntre } from "./format";
import { ORIGENS_LEAD } from "./publicClientes";
import {
  encontrarEtapaPorId,
  type Pipeline,
} from "./pipelines";

export const CAMPOS_OPORTUNIDADE =
  "id, cliente_id, pipeline_id, etapa_id, stage, valor_estimado, potencia_kwp, consultor_id, origem, motivo_perda, etapa_entrada_em, dias_na_etapa_desde, created_at, updated_at" as const;

export type OportunidadeRow = {
  id: string;
  cliente_id: string;
  pipeline_id: string | null;
  etapa_id: string | null;
  stage: string;
  valor_estimado: number;
  potencia_kwp: number;
  consultor_id: string | null;
  origem: string;
  motivo_perda: string | null;
  etapa_entrada_em: string | null;
  dias_na_etapa_desde: string;
  created_at: string;
  updated_at: string;
};

export const moverOportunidadeSchema = z
  .object({
    pipeline: z.string().trim().min(1).max(100).optional(),
    etapa: z.string().trim().min(1).max(100),
    motivo_perda: z.string().trim().min(1).max(2000).optional(),
  })
  .strict();

export const criarOportunidadeSchema = z
  .object({
    cliente_id: z.string().uuid(),
    pipeline: z.string().trim().min(1).max(100).optional(),
    etapa: z.string().trim().min(1).max(100).optional(),
    valor_estimado: z.number().finite().nonnegative().optional(),
    potencia_kwp: z.number().finite().nonnegative().optional(),
    consultor_id: z.string().uuid().nullish(),
    origem: z.enum(ORIGENS_LEAD).optional(),
    motivo_perda: z.string().trim().min(1).max(2000).optional(),
  })
  .strict();

export function pipelinePublica(pipeline: Pipeline) {
  return {
    id: pipeline.id,
    nome: pipeline.nome,
    area: pipeline.area,
    ativo: pipeline.ativo,
    etapas: pipeline.etapas.map((etapa) => ({
      id: etapa.id,
      pipeline_id: etapa.pipelineId,
      codigo: etapa.codigo,
      nome: etapa.nome,
      ordem: etapa.ordem,
      tipo: etapa.tipo,
      prazo_dias: etapa.prazoDias,
      stage_legado: etapa.stageLegado,
    })),
  };
}

export function oportunidadePublica(row: OportunidadeRow, pipelines: Pipeline[]) {
  const local = row.etapa_id ? encontrarEtapaPorId(pipelines, row.etapa_id) : null;
  return {
    id: row.id,
    cliente_id: row.cliente_id,
    pipeline_id: row.pipeline_id,
    etapa_id: row.etapa_id,
    pipeline: local?.pipeline.nome ?? null,
    etapa: local?.etapa.codigo ?? null,
    etapa_nome: local?.etapa.nome ?? null,
    prazo_dias: local?.etapa.prazoDias ?? null,
    dias_na_etapa: diasEntre(row.etapa_entrada_em ?? row.dias_na_etapa_desde),
    stage: row.stage,
    valor_estimado: Number(row.valor_estimado),
    potencia_kwp: Number(row.potencia_kwp),
    consultor_id: row.consultor_id,
    origem: row.origem,
    motivo_perda: row.motivo_perda,
    etapa_entrada_em: row.etapa_entrada_em,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}
