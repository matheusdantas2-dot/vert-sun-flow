// Endpoint público para localizar ou criar clientes pelo telefone.
// O chamador (n8n) precisa enviar o cabeçalho: Authorization: Bearer <token>
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { iguais, semAcesso, tokenNaoConfigurado, tokenRecebido } from "@/lib/n8nAuth";
import {
  ORIGENS_LEAD,
  normalizarTelefone,
  telefoneValido,
} from "@/lib/publicClientes";
import {
  buscarClientePorTelefone,
  criarClientePublico,
} from "@/lib/publicClientes.server";

const clienteSchema = z
  .object({
    nome: z.string().trim().min(1).max(200),
    telefone: z.string().trim().min(1).max(40),
    origem: z.enum(ORIGENS_LEAD).optional(),
    consentimento_whatsapp: z.boolean().nullish(),
  })
  .strict();

function telefoneDaRequisicao(valor: string) {
  const normalizado = normalizarTelefone(valor);
  return telefoneValido(normalizado) ? normalizado : null;
}

export const Route = createFileRoute("/api/public/clientes")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const esperado = process.env["N8N_API_TOKEN"];
        if (!esperado) return tokenNaoConfigurado();

        const recebido = tokenRecebido(request);
        if (!recebido || !iguais(recebido, esperado)) return semAcesso("Token inválido.");

        const url = new URL(request.url);
        const normalizado = telefoneDaRequisicao(url.searchParams.get("telefone") ?? "");
        if (!normalizado) {
          return Response.json(
            { erro: "Informe um telefone brasileiro válido com 10 ou 11 dígitos." },
            { status: 400, headers: { "Cache-Control": "no-store" } },
          );
        }

        const resultado = await buscarClientePorTelefone(normalizado);
        if (resultado.erro) {
          return Response.json(
            { erro: "Não foi possível buscar o cliente.", detalhe: resultado.erro },
            { status: 500, headers: { "Cache-Control": "no-store" } },
          );
        }
        if (!resultado.cliente) {
          return Response.json(
            { erro: "Cliente não encontrado." },
            { status: 404, headers: { "Cache-Control": "no-store" } },
          );
        }

        return Response.json(resultado.cliente, { headers: { "Cache-Control": "no-store" } });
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

        const parsed = clienteSchema.safeParse(body);
        if (!parsed.success) {
          return Response.json(
            { erro: "Dados inválidos. Envie nome, telefone, origem e consentimento_whatsapp." },
            { status: 400, headers: { "Cache-Control": "no-store" } },
          );
        }

        const normalizado = telefoneDaRequisicao(parsed.data.telefone);
        if (!normalizado) {
          return Response.json(
            { erro: "Informe um telefone brasileiro válido com 10 ou 11 dígitos." },
            { status: 400, headers: { "Cache-Control": "no-store" } },
          );
        }

        const existente = await buscarClientePorTelefone(normalizado);
        if (existente.erro) {
          return Response.json(
            { erro: "Não foi possível verificar o telefone.", detalhe: existente.erro },
            { status: 500, headers: { "Cache-Control": "no-store" } },
          );
        }
        if (existente.cliente) {
          return Response.json(existente.cliente, {
            status: 200,
            headers: { "Cache-Control": "no-store" },
          });
        }

        const criado = await criarClientePublico({
          nome: parsed.data.nome,
          telefone: normalizado,
          origem: parsed.data.origem ?? "prospeccao",
          consentimento_whatsapp: parsed.data.consentimento_whatsapp ?? null,
        });
        if (criado.erro || !criado.cliente) {
          return Response.json(
            { erro: "Não foi possível criar o cliente.", detalhe: criado.erro },
            { status: 500, headers: { "Cache-Control": "no-store" } },
          );
        }

        return Response.json(criado.cliente, {
          status: 201,
          headers: { "Cache-Control": "no-store" },
        });
      },
    },
  },
});
