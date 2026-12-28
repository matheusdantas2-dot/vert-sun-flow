// Validação do payload recebido pelo endpoint público de atividades.
import { z } from "zod";

export const atividadeSchema = z
  .object({
    cliente_id: z.string().uuid(),
    tipo: z.string().trim().min(1).max(50),
    titulo: z.string().trim().min(1).max(300),
    descricao: z.string().trim().max(5000).nullish(),
    status: z.string().trim().min(1).max(50),
  })
  .strict();
