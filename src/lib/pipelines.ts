import { STAGES, type StageId } from "./types";

export const PIPELINE_COMERCIAL = "Comercial Vert";
export const PIPELINE_ENGENHARIA = "Engenharia";
export const ETAPA_INICIAL = "prospeccao";

export type PipelineRow = {
  id: string;
  nome: string;
  area: string;
  ativo: boolean;
};

export type PipelineEtapaRow = {
  id: string;
  pipeline_id: string;
  codigo: string;
  nome: string;
  ordem: number;
  tipo: string;
  prazo_dias: number | null;
  stage_legado: string | null;
};

export type PipelineEtapa = {
  id: string;
  pipelineId: string;
  codigo: string;
  nome: string;
  ordem: number;
  tipo: string;
  prazoDias: number | null;
  stageLegado: string | null;
};

export type Pipeline = PipelineRow & {
  etapas: PipelineEtapa[];
};

export type DestinoEtapa = {
  pipeline: Pipeline;
  etapa: PipelineEtapa;
};

const ORDEM_PIPELINES = [PIPELINE_COMERCIAL, PIPELINE_ENGENHARIA, "Instalação", "Pós-venda"];

export function normalizarNome(valor: string) {
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

export function ordenarPipelines(pipelines: Pipeline[]) {
  return [...pipelines].sort((a, b) => {
    const ordemA = ORDEM_PIPELINES.findIndex((nome) => normalizarNome(nome) === normalizarNome(a.nome));
    const ordemB = ORDEM_PIPELINES.findIndex((nome) => normalizarNome(nome) === normalizarNome(b.nome));
    const indiceA = ordemA === -1 ? ORDEM_PIPELINES.length : ordemA;
    const indiceB = ordemB === -1 ? ORDEM_PIPELINES.length : ordemB;
    return indiceA - indiceB || a.nome.localeCompare(b.nome, "pt-BR");
  });
}

export function montarPipelines(pipelines: PipelineRow[], etapas: PipelineEtapaRow[]): Pipeline[] {
  const porPipeline = new Map<string, PipelineEtapa[]>();

  for (const row of etapas) {
    const etapa: PipelineEtapa = {
      id: row.id,
      pipelineId: row.pipeline_id,
      codigo: row.codigo,
      nome: row.nome,
      ordem: row.ordem,
      tipo: row.tipo,
      prazoDias: row.prazo_dias,
      stageLegado: row.stage_legado,
    };
    const lista = porPipeline.get(row.pipeline_id) ?? [];
    lista.push(etapa);
    porPipeline.set(row.pipeline_id, lista);
  }

  return ordenarPipelines(
    pipelines.map((pipeline) => ({
      ...pipeline,
      etapas: (porPipeline.get(pipeline.id) ?? []).sort((a, b) => a.ordem - b.ordem),
    })),
  );
}

export function encontrarPipeline(pipelines: Pipeline[], valor: string) {
  const normalizado = normalizarNome(valor);
  return pipelines.find((pipeline) => pipeline.id === valor || normalizarNome(pipeline.nome) === normalizado) ?? null;
}

export function encontrarEtapa(pipeline: Pipeline, valor: string) {
  const normalizado = normalizarNome(valor);
  return (
    pipeline.etapas.find(
      (etapa) =>
        etapa.id === valor ||
        normalizarNome(etapa.codigo) === normalizado ||
        normalizarNome(etapa.nome) === normalizado,
    ) ?? null
  );
}

export function encontrarEtapaPorId(pipelines: Pipeline[], etapaId: string): DestinoEtapa | null {
  for (const pipeline of pipelines) {
    const etapa = pipeline.etapas.find((item) => item.id === etapaId);
    if (etapa) return { pipeline, etapa };
  }
  return null;
}

export function primeiraEtapa(pipeline: Pipeline) {
  return [...pipeline.etapas].sort((a, b) => a.ordem - b.ordem)[0] ?? null;
}

export function etapaPerdida(etapa: PipelineEtapa) {
  return (
    etapa.tipo === "perdida" ||
    normalizarNome(etapa.codigo) === "perdido" ||
    normalizarNome(etapa.nome) === "perdido"
  );
}

export function destinoAutomatico(pipelines: Pipeline[], destino: DestinoEtapa): DestinoEtapa {
  if (
    normalizarNome(destino.pipeline.nome) === normalizarNome(PIPELINE_COMERCIAL) &&
    normalizarNome(destino.etapa.codigo) === "contrato"
  ) {
    const engenharia = encontrarPipeline(pipelines, PIPELINE_ENGENHARIA);
    const documentacao = engenharia ? encontrarEtapa(engenharia, "documentacao") : null;
    if (engenharia && documentacao) return { pipeline: engenharia, etapa: documentacao };
  }
  return destino;
}

export function etapaPorStageLegado(pipelines: Pipeline[], stage: StageId): DestinoEtapa | null {
  const preferencia =
    stage === "ativado"
      ? ["Instalação", PIPELINE_COMERCIAL, "Pós-venda", PIPELINE_ENGENHARIA]
      : [PIPELINE_COMERCIAL, PIPELINE_ENGENHARIA, "Instalação", "Pós-venda"];

  for (const nome of preferencia) {
    const pipeline = encontrarPipeline(pipelines, nome);
    const etapa = pipeline?.etapas.find(
      (item) => item.stageLegado === stage || normalizarNome(item.codigo) === normalizarNome(stage),
    );
    if (pipeline && etapa) return { pipeline, etapa };
  }

  for (const pipeline of pipelines) {
    const etapa = pipeline.etapas.find(
      (item) => item.stageLegado === stage || normalizarNome(item.codigo) === normalizarNome(stage),
    );
    if (etapa) return { pipeline, etapa };
  }
  return null;
}

export function corEtapa(etapa: PipelineEtapa) {
  return STAGES.find((stage) => stage.id === etapa.stageLegado)?.cor ?? "var(--stage-prospeccao)";
}

export function prazoEstourado(etapa: PipelineEtapa | undefined, dias: number) {
  return !!etapa && etapa.tipo === "aberta" && etapa.prazoDias !== null && dias > etapa.prazoDias;
}
