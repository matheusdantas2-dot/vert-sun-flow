import {
  montarPipelines,
  type Pipeline,
  type PipelineEtapaRow,
  type PipelineRow,
} from "./pipelines";

export async function listarPipelinesServer(): Promise<Pipeline[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [pipelinesRes, etapasRes] = await Promise.all([
    supabaseAdmin.from("pipelines").select("id, nome, area, ativo").eq("ativo", true),
    supabaseAdmin
      .from("pipeline_etapas")
      .select("id, pipeline_id, codigo, nome, ordem, tipo, prazo_dias, stage_legado")
      .order("ordem", { ascending: true }),
  ]);

  if (pipelinesRes.error) throw new Error(pipelinesRes.error.message);
  if (etapasRes.error) throw new Error(etapasRes.error.message);

  return montarPipelines(
    (pipelinesRes.data ?? []) as PipelineRow[],
    (etapasRes.data ?? []) as PipelineEtapaRow[],
  );
}
