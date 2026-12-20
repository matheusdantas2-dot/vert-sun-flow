-- ETAPA 2 · PARTE B (destrutiva: rodar SOMENTE depois que o front novo estiver no ar
-- e o portal de homologação tiver sido testado com um processo de teste)

-- Tabela: anônimo sem acesso direto
REVOKE ALL ON public.homologacoes FROM anon;
DROP POLICY IF EXISTS homologacoes_public_select ON public.homologacoes;
DROP POLICY IF EXISTS homologacoes_public_update ON public.homologacoes;

-- Equipe autenticada: só o próprio consultor ou staff
DROP POLICY IF EXISTS homologacoes_auth_all ON public.homologacoes;
CREATE POLICY homologacoes_staff_all ON public.homologacoes
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()) OR consultor_id = auth.uid())
  WITH CHECK (public.is_staff(auth.uid()) OR consultor_id = auth.uid());

-- Storage: remove as políticas abertas antigas
DROP POLICY IF EXISTS homologacao_docs_insert_all ON storage.objects;
DROP POLICY IF EXISTS homologacao_docs_select_all ON storage.objects;
DROP POLICY IF EXISTS homologacao_docs_delete_auth ON storage.objects;