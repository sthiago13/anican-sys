-- Migración: cerrar el acceso RLS a usuarios autenticados sin perfil (#47) y eliminar
-- políticas heredadas duplicadas (#48).
--
-- Contexto:
--   * Las políticas operativas usaban `TO authenticated USING (true)`, por lo que cualquier
--     cuenta de Supabase Auth (aunque no tuviera fila en public.perfiles) leía expedientes
--     y podía crear/editar pacientes y representantes.
--   * En public.donaciones_entregadas seguían vivas las políticas de
--     20260801140000_corregir_linter_y_ajustar_seguridad.sql, entre ellas una `FOR ALL`
--     que, combinada con OR, permitía a cualquier autenticado escribir egresos.
--   * En public.tasas_cambio seguía viva la lectura `USING (true)` de la migración inicial y
--     una política administrativa duplicada; en public.perfiles, un INSERT duplicado.
--
-- Matriz resultante (sin cambios funcionales para usuarios con perfil):
--   tabla                    | SELECT     | INSERT     | UPDATE     | DELETE
--   perfiles                 | autorizado | admin      | admin      | —
--   representantes, pacientes| autorizado | autorizado | autorizado | admin
--   diagnosticos, catalogo_ayudas, donaciones_recibidas,
--   donaciones_entregadas, tasas_cambio
--                            | autorizado | admin      | admin      | admin
--   "autorizado" = fila en public.perfiles con rol Administrador o Voluntario.

-- 1. Función de autorización ------------------------------------------------------------
-- SECURITY DEFINER para leer public.perfiles sin recursión de RLS; search_path vacío para
-- que ningún objeto de un esquema controlado por el usuario pueda suplantar las referencias.
CREATE OR REPLACE FUNCTION public.es_usuario_autorizado()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.perfiles
    WHERE id = (SELECT auth.uid())
      AND rol IN ('Administrador', 'Voluntario')
  );
$$;

COMMENT ON FUNCTION public.es_usuario_autorizado() IS
  'TRUE si auth.uid() tiene perfil con rol Administrador o Voluntario. Usar como (select public.es_usuario_autorizado()) en políticas RLS.';

REVOKE ALL ON FUNCTION public.es_usuario_autorizado() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.es_usuario_autorizado() TO authenticated;

-- es_administrador() ya usa nombres calificados; se alinea su search_path con el anterior.
ALTER FUNCTION public.es_administrador() SET search_path = '';

-- 2. Políticas heredadas señaladas en #48 (explícitas por trazabilidad) -------------------
DROP POLICY IF EXISTS "Permitir escritura de donaciones_entregadas a autenticados" ON public.donaciones_entregadas;
DROP POLICY IF EXISTS "Permitir lectura de donaciones_entregadas a autenticados" ON public.donaciones_entregadas;
DROP POLICY IF EXISTS "Permitir lectura de tasas a todos los autenticados" ON public.tasas_cambio;
DROP POLICY IF EXISTS "Administradores gestionan tasas de cambio" ON public.tasas_cambio;
DROP POLICY IF EXISTS "Administradores gestionan perfiles" ON public.perfiles;

-- 3. Reinicio completo de políticas en las tablas operativas del ERP -----------------------
-- Las políticas permisivas se combinan con OR: una sola política olvidada (creada por una
-- migración antigua o desde el dashboard) basta para reabrir el acceso. Por eso se eliminan
-- todas las políticas existentes en estas tablas y se recrea la matriz canónica.
DO $$
DECLARE
  v_policy RECORD;
BEGIN
  FOR v_policy IN
    SELECT schemaname, tablename, policyname
    FROM pg_catalog.pg_policies
    WHERE schemaname = 'public'
      AND tablename IN (
        'perfiles', 'representantes', 'pacientes', 'diagnosticos', 'catalogo_ayudas',
        'donaciones_recibidas', 'donaciones_entregadas', 'tasas_cambio'
      )
  LOOP
    EXECUTE format('DROP POLICY %I ON %I.%I', v_policy.policyname, v_policy.schemaname, v_policy.tablename);
  END LOOP;
END;
$$;

-- perfiles
CREATE POLICY "Usuarios autorizados consultan perfiles"
  ON public.perfiles FOR SELECT TO authenticated
  USING ((SELECT public.es_usuario_autorizado()));
CREATE POLICY "Administradores insertan perfiles"
  ON public.perfiles FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.es_administrador()));
CREATE POLICY "Administradores actualizan perfiles"
  ON public.perfiles FOR UPDATE TO authenticated
  USING ((SELECT public.es_administrador()))
  WITH CHECK ((SELECT public.es_administrador()));

-- representantes: Voluntario crea y edita; solo Administrador elimina.
CREATE POLICY "Usuarios autorizados consultan representantes"
  ON public.representantes FOR SELECT TO authenticated
  USING ((SELECT public.es_usuario_autorizado()));
CREATE POLICY "Usuarios autorizados insertan representantes"
  ON public.representantes FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.es_usuario_autorizado()));
CREATE POLICY "Usuarios autorizados actualizan representantes"
  ON public.representantes FOR UPDATE TO authenticated
  USING ((SELECT public.es_usuario_autorizado()))
  WITH CHECK ((SELECT public.es_usuario_autorizado()));
CREATE POLICY "Administradores eliminan representantes"
  ON public.representantes FOR DELETE TO authenticated
  USING ((SELECT public.es_administrador()));

-- pacientes: Voluntario crea y edita; solo Administrador elimina.
CREATE POLICY "Usuarios autorizados consultan pacientes"
  ON public.pacientes FOR SELECT TO authenticated
  USING ((SELECT public.es_usuario_autorizado()));
CREATE POLICY "Usuarios autorizados insertan pacientes"
  ON public.pacientes FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.es_usuario_autorizado()));
CREATE POLICY "Usuarios autorizados actualizan pacientes"
  ON public.pacientes FOR UPDATE TO authenticated
  USING ((SELECT public.es_usuario_autorizado()))
  WITH CHECK ((SELECT public.es_usuario_autorizado()));
CREATE POLICY "Administradores eliminan pacientes"
  ON public.pacientes FOR DELETE TO authenticated
  USING ((SELECT public.es_administrador()));

-- Tablas de solo lectura para Voluntarios; escritura reservada al Administrador.
-- Se usan políticas por comando (no FOR ALL) para que SELECT quede cubierto por una sola
-- política y la intención de cada comando sea auditable en pg_policies.
DO $$
DECLARE
  v_tabla TEXT;
  v_etiqueta TEXT;
BEGIN
  FOR v_tabla, v_etiqueta IN
    VALUES
      ('diagnosticos', 'diagnosticos'),
      ('catalogo_ayudas', 'catalogo de ayudas'),
      ('donaciones_recibidas', 'donaciones recibidas'),
      ('donaciones_entregadas', 'donaciones entregadas'),
      ('tasas_cambio', 'tasas')
  LOOP
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING ((SELECT public.es_usuario_autorizado()))',
      'Usuarios autorizados consultan ' || v_etiqueta, v_tabla);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK ((SELECT public.es_administrador()))',
      'Administradores insertan ' || v_etiqueta, v_tabla);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING ((SELECT public.es_administrador())) WITH CHECK ((SELECT public.es_administrador()))',
      'Administradores actualizan ' || v_etiqueta, v_tabla);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING ((SELECT public.es_administrador()))',
      'Administradores eliminan ' || v_etiqueta, v_tabla);
  END LOOP;
END;
$$;

-- 4. Helper interno de caja ------------------------------------------------------------
-- ajustar_saldo_caja() es SECURITY DEFINER y solo debe ejecutarse desde los triggers de
-- donaciones (también SECURITY DEFINER). REVOKE ... FROM PUBLIC no basta en Supabase porque
-- los privilegios por defecto conceden EXECUTE directamente a anon y authenticated, lo que
-- permitía alterar saldos vía RPC sin pasar por RLS.
REVOKE ALL ON FUNCTION public.ajustar_saldo_caja(VARCHAR, NUMERIC) FROM PUBLIC, anon, authenticated;

-- 5. Privilegios de la Edge Function crear-usuario ------------------------------------
-- La función consulta el rol del solicitante e inserta el perfil con service_role. Se
-- concede explícitamente para no depender de los privilegios por defecto del esquema
-- (los proyectos nuevos ya no exponen tablas a los roles de la Data API automáticamente).
GRANT SELECT, INSERT ON TABLE public.perfiles TO service_role;
