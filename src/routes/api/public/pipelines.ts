// Lista as pipelines e etapas para integrações externas autenticadas.
import { createFileRoute } from "@tanstack/react-router";
import { iguais, semAcesso, tokenNaoConfigurado, tokenRecebido } from "@/lib/n8nAuth";
import { pipelinePublica } from "@/lib/publicOportunidades";
import { listarPipelinesServer } from "@/lib/publicOportunidades.server";

export const Route = createFileRoute("/api/public/pipelines")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const esperado = process.env["N8N_API_TOKEN"];
        if (!esperado) return tokenNaoConfigurado();
        const recebido = tokenRecebido(request);
        if (!recebido || !iguais(recebido, esperado)) return semAcesso("Token inválido.");

        try {
          const pipelines = await listarPipelinesServer();
          return Response.json(pipelines.map(pipelinePublica), {
            headers: { "Cache-Control": "no-store" },
          });
        } catch (error) {
          return Response.json(
            {
              erro: "Não foi possível listar as pipelines.",
              detalhe: error instanceof Error ? error.message : "Erro desconhecido",
            },
            { status: 500, headers: { "Cache-Control": "no-store" } },
          );
        }
      },
    },
  },
});
