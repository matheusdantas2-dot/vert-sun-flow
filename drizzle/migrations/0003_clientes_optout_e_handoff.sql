ALTER TABLE public.clientes
  ADD COLUMN IF NOT EXISTS opt_out_em timestamp with time zone,
  ADD COLUMN IF NOT EXISTS aguardando_atendimento_humano boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.clientes.opt_out_em IS 'Data e hora em que o cliente pediu para não receber mais mensagens.';
COMMENT ON COLUMN public.clientes.aguardando_atendimento_humano IS 'Indica que o cliente aguarda atendimento humano, sem alterar o estágio do funil.';