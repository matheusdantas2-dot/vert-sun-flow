// Validações compartilhadas pelos endpoints públicos de atendimento.
import { z } from "zod";

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const handoffSchema = z
  .object({
    motivo: z.string().trim().min(1).max(5000),
  })
  .strict();

export function limiteInteracoes(valor: string | null) {
  if (valor === null || valor === "") return 20;
  if (!/^\d+$/.test(valor)) return null;

  const limite = Number(valor);
  return limite >= 1 && limite <= 100 ? limite : null;
}
