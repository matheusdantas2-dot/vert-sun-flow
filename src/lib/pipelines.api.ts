import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  montarPipelines,
  type Pipeline,
  type PipelineEtapaRow,
  type PipelineRow,
} from "./pipelines";

export async function carregarPipelines(): Promise<Pipeline[]> {
  const [pipelinesRes, etapasRes] = await Promise.all([
    supabase.from("pipelines").select("id, nome, area, ativo").eq("ativo", true),
    supabase
      .from("pipeline_etapas")
      .select("id, pipeline_id, codigo, nome, ordem, tipo, prazo_dias, stage_legado")
      .order("ordem", { ascending: true }),
  ]);

  if (pipelinesRes.error) throw pipelinesRes.error;
  if (etapasRes.error) throw etapasRes.error;

  return montarPipelines(
    (pipelinesRes.data ?? []) as PipelineRow[],
    (etapasRes.data ?? []) as PipelineEtapaRow[],
  );
}

export function usePipelinesQuery() {
  return useQuery({
    queryKey: ["pipelines"],
    queryFn: carregarPipelines,
  });
}
