-- Contratos: equipe gestora ou consultor responsável
DROP POLICY contratos_insert ON public.contratos;
DROP POLICY contratos_select ON public.contratos;
DROP POLICY contratos_update ON public.contratos;

CREATE POLICY contratos_insert ON public.contratos
  FOR INSERT TO authenticated
  WITH CHECK (
    (select public.is_staff((select auth.uid())))
    OR consultor_id = (select auth.uid())
  );
CREATE POLICY contratos_select ON public.contratos
  FOR SELECT TO authenticated
  USING (
    (select public.is_staff((select auth.uid())))
    OR consultor_id = (select auth.uid())
  );
CREATE POLICY contratos_update ON public.contratos
  FOR UPDATE TO authenticated
  USING (
    (select public.is_staff((select auth.uid())))
    OR consultor_id = (select auth.uid())
  )
  WITH CHECK (
    (select public.is_staff((select auth.uid())))
    OR consultor_id = (select auth.uid())
  );

-- Financeiro: somente admin/gestor
DROP POLICY lancamentos_delete ON public.lancamentos;
DROP POLICY lancamentos_insert ON public.lancamentos;
DROP POLICY lancamentos_select ON public.lancamentos;
DROP POLICY lancamentos_update ON public.lancamentos;

CREATE POLICY lancamentos_delete ON public.lancamentos
  FOR DELETE TO authenticated
  USING ((select public.is_staff((select auth.uid()))));
CREATE POLICY lancamentos_insert ON public.lancamentos
  FOR INSERT TO authenticated
  WITH CHECK ((select public.is_staff((select auth.uid()))));
CREATE POLICY lancamentos_select ON public.lancamentos
  FOR SELECT TO authenticated
  USING ((select public.is_staff((select auth.uid()))));
CREATE POLICY lancamentos_update ON public.lancamentos
  FOR UPDATE TO authenticated
  USING ((select public.is_staff((select auth.uid()))))
  WITH CHECK ((select public.is_staff((select auth.uid()))));

DROP POLICY despesas_fixas_delete ON public.despesas_fixas;
DROP POLICY despesas_fixas_insert ON public.despesas_fixas;
DROP POLICY despesas_fixas_select ON public.despesas_fixas;
DROP POLICY despesas_fixas_update ON public.despesas_fixas;

CREATE POLICY despesas_fixas_delete ON public.despesas_fixas
  FOR DELETE TO authenticated
  USING ((select public.is_staff((select auth.uid()))));
CREATE POLICY despesas_fixas_insert ON public.despesas_fixas
  FOR INSERT TO authenticated
  WITH CHECK ((select public.is_staff((select auth.uid()))));
CREATE POLICY despesas_fixas_select ON public.despesas_fixas
  FOR SELECT TO authenticated
  USING ((select public.is_staff((select auth.uid()))));
CREATE POLICY despesas_fixas_update ON public.despesas_fixas
  FOR UPDATE TO authenticated
  USING ((select public.is_staff((select auth.uid()))))
  WITH CHECK ((select public.is_staff((select auth.uid()))));

-- Perfis e papéis: o próprio usuário ou a equipe gestora
DROP POLICY profiles_select_authenticated ON public.profiles;
CREATE POLICY profiles_select_authenticated ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = (select auth.uid())
    OR (select public.is_staff((select auth.uid())))
  );

DROP POLICY user_roles_select_authenticated ON public.user_roles;
CREATE POLICY user_roles_select_authenticated ON public.user_roles
  FOR SELECT TO authenticated
  USING (
    user_id = (select auth.uid())
    OR (select public.is_staff((select auth.uid())))
  );

-- Homologações: o portal anônimo continua pelos RPCs por token
DROP POLICY homologacoes_auth_all ON public.homologacoes;
DROP POLICY homologacoes_public_select ON public.homologacoes;
DROP POLICY homologacoes_public_update ON public.homologacoes;

CREATE POLICY homologacoes_auth_all ON public.homologacoes
  FOR ALL TO authenticated
  USING (
    (select public.is_staff((select auth.uid())))
    OR consultor_id = (select auth.uid())
  )
  WITH CHECK (
    (select public.is_staff((select auth.uid())))
    OR consultor_id = (select auth.uid())
  );

-- Compartilhamentos: gestão pela equipe gestora ou pelo consultor da proposta
DROP POLICY "delete publico shares" ON public.propostas_compartilhadas;
DROP POLICY "insercao publica shares" ON public.propostas_compartilhadas;
DROP POLICY "leitura publica shares" ON public.propostas_compartilhadas;
DROP POLICY "update publico shares" ON public.propostas_compartilhadas;

CREATE POLICY shares_select_responsavel ON public.propostas_compartilhadas
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.propostas p
      WHERE p.id::text = proposta_id
        AND (
          p.consultor_id = (select auth.uid())
          OR (select public.is_staff((select auth.uid())))
        )
    )
  );
CREATE POLICY shares_insert_responsavel ON public.propostas_compartilhadas
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.propostas p
      WHERE p.id::text = proposta_id
        AND (
          p.consultor_id = (select auth.uid())
          OR (select public.is_staff((select auth.uid())))
        )
    )
  );
CREATE POLICY shares_update_responsavel ON public.propostas_compartilhadas
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.propostas p
      WHERE p.id::text = proposta_id
        AND (
          p.consultor_id = (select auth.uid())
          OR (select public.is_staff((select auth.uid())))
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.propostas p
      WHERE p.id::text = proposta_id
        AND (
          p.consultor_id = (select auth.uid())
          OR (select public.is_staff((select auth.uid())))
        )
    )
  );
CREATE POLICY shares_delete_staff ON public.propostas_compartilhadas
  FOR DELETE TO authenticated
  USING ((select public.is_staff((select auth.uid()))));

-- Aberturas: leitura interna pelo responsável; registro público somente pela função por token
DROP POLICY "insercao publica aberturas" ON public.proposta_aberturas;
DROP POLICY "leitura publica aberturas" ON public.proposta_aberturas;

CREATE POLICY aberturas_select_responsavel ON public.proposta_aberturas
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.propostas_compartilhadas s
      JOIN public.propostas p ON p.id::text = s.proposta_id
      WHERE s.id = share_id
        AND (
          p.consultor_id = (select auth.uid())
          OR (select public.is_staff((select auth.uid())))
        )
    )
  );

-- Abre um link válido, registra a abertura e atualiza o total em uma única operação
CREATE OR REPLACE FUNCTION public.abrir_proposta_compartilhada(
  p_token text,
  p_ip text,
  p_user_agent text,
  p_referer text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_share public.propostas_compartilhadas%ROWTYPE;
BEGIN
  SELECT * INTO v_share
    FROM public.propostas_compartilhadas
   WHERE token = p_token
   FOR UPDATE;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  IF NOT v_share.ativo OR v_share.expira_em <= now() THEN
    RETURN to_jsonb(v_share);
  END IF;

  INSERT INTO public.proposta_aberturas
    (share_id, proposta_id, ip, user_agent, referer)
  VALUES
    (v_share.id, v_share.proposta_id, p_ip, p_user_agent, p_referer);

  UPDATE public.propostas_compartilhadas
     SET total_aberturas = total_aberturas + 1,
         ultima_abertura = now()
   WHERE id = v_share.id
  RETURNING * INTO v_share;

  RETURN to_jsonb(v_share);
END;
$$;
REVOKE ALL ON FUNCTION public.abrir_proposta_compartilhada(text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.abrir_proposta_compartilhada(text, text, text, text) TO anon, authenticated;

-- Storage: remove somente as quatro regras públicas selecionadas
DROP POLICY homologacao_docs_select_all ON storage.objects;
DROP POLICY homologacao_docs_delete_auth ON storage.objects;
DROP POLICY "delete publico pdf" ON storage.objects;
DROP POLICY "update publico pdf" ON storage.objects;

CREATE POLICY propostas_pdf_staff_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'propostas-pdf'
    AND (select public.is_staff((select auth.uid())))
  )
  WITH CHECK (
    bucket_id = 'propostas-pdf'
    AND (select public.is_staff((select auth.uid())))
  );
CREATE POLICY propostas_pdf_staff_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'propostas-pdf'
    AND (select public.is_staff((select auth.uid())))
  );