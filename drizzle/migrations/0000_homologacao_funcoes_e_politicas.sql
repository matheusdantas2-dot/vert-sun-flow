-- ETAPA 2 · PARTE A (aditiva, segura para rodar antes do deploy do front)
-- Cria as funções públicas por token e a política de upload restrita à pasta do token.
-- Não remove nada: o site atual continua funcionando.

-- Validação de token (usada pela política de upload do storage)
CREATE OR REPLACE FUNCTION public.homologacao_token_valido(p_token text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.homologacoes WHERE token = p_token);
$$;
GRANT EXECUTE ON FUNCTION public.homologacao_token_valido(text) TO anon, authenticated;

-- Leitura do processo pelo portal (sem campos internos)
CREATE OR REPLACE FUNCTION public.homologacao_publica(p_token text)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT (to_jsonb(h) - 'observacoes_internas' - 'consultor_id' - 'cliente_id' - 'card_id')
  FROM public.homologacoes h
  WHERE h.token = p_token
  LIMIT 1;
$$;
GRANT EXECUTE ON FUNCTION public.homologacao_publica(text) TO anon, authenticated;

-- Cliente preenche os próprios dados (somente campos da lista)
CREATE OR REPLACE FUNCTION public.homologacao_atualizar_dados(p_token text, p_dados jsonb)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_filtrado jsonb;
BEGIN
  SELECT COALESCE(jsonb_object_agg(key, value), '{}'::jsonb)
    INTO v_filtrado
  FROM jsonb_each(COALESCE(p_dados, '{}'::jsonb))
  WHERE key IN ('nome','cpf','rg','telefone','email','uc','cep','rua','numero',
                'bairro','cidade','uf','consumo1','consumo2','consumo3','ligacao',
                'potenciaAtual','potenciaAumento');

  UPDATE public.homologacoes
     SET dados_cliente = dados_cliente || v_filtrado
   WHERE token = p_token;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'token invalido' USING ERRCODE = '42501';
  END IF;
END;
$$;
GRANT EXECUTE ON FUNCTION public.homologacao_atualizar_dados(text, jsonb) TO anon, authenticated;

-- Cliente envia um documento: só muda de pendente/rejeitado para recebido.
-- Nunca altera aprovado nem observação da engenharia.
CREATE OR REPLACE FUNCTION public.homologacao_enviar_documento(
  p_token text, p_doc_id text, p_path text, p_nome text
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_docs jsonb;
BEGIN
  IF p_path IS NULL OR left(p_path, length(p_token) + 1) <> p_token || '/' THEN
    RAISE EXCEPTION 'caminho invalido' USING ERRCODE = '42501';
  END IF;

  SELECT documentos INTO v_docs
    FROM public.homologacoes
   WHERE token = p_token
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'token invalido' USING ERRCODE = '42501';
  END IF;

  UPDATE public.homologacoes
     SET documentos = (
       SELECT COALESCE(jsonb_agg(
         CASE
           WHEN d->>'id' = p_doc_id AND d->>'status' IN ('pendente','rejeitado')
           THEN d || jsonb_build_object(
                  'status', 'recebido',
                  'arquivoPath', p_path,
                  'arquivoNome', p_nome,
                  'enviadoEm', now(),
                  'observacao', NULL)
           ELSE d
         END
       ), '[]'::jsonb)
       FROM jsonb_array_elements(v_docs) AS d
     )
   WHERE token = p_token;
END;
$$;
GRANT EXECUTE ON FUNCTION public.homologacao_enviar_documento(text, text, text, text) TO anon, authenticated;

-- Storage: cliente só envia para a pasta do próprio token (sem ler, listar ou apagar)
CREATE POLICY homologacao_docs_cliente_upload ON storage.objects
  FOR INSERT TO anon
  WITH CHECK (
    bucket_id = 'homologacao-docs'
    AND public.homologacao_token_valido((storage.foldername(name))[1])
  );

-- Equipe interna: envia, lê e apaga
CREATE POLICY homologacao_docs_staff_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'homologacao-docs' AND public.is_staff(auth.uid()));

CREATE POLICY homologacao_docs_staff_select ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'homologacao-docs' AND public.is_staff(auth.uid()));

CREATE POLICY homologacao_docs_staff_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'homologacao-docs' AND public.is_staff(auth.uid()));