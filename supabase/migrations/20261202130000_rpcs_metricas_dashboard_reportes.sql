-- Migración: RPCs analíticas para Dashboard, Estadísticas de Donaciones y Reportes (#50)
-- Evita el límite silencioso de 1000 filas de PostgREST trasladando las agregaciones a PostgreSQL,
-- respetando RLS mediante SECURITY INVOKER y usando la columna contable `fecha` en donaciones.

-- 1. Índices de apoyo sobre columnas de filtro, fecha y llaves foráneas ----------------
CREATE INDEX IF NOT EXISTS idx_pacientes_estado_created_at
  ON public.pacientes (estado, created_at);

CREATE INDEX IF NOT EXISTS idx_pacientes_id_diagnostico
  ON public.pacientes (id_diagnostico);

CREATE INDEX IF NOT EXISTS idx_donaciones_recibidas_fecha
  ON public.donaciones_recibidas (fecha DESC);

CREATE INDEX IF NOT EXISTS idx_donaciones_recibidas_id_ayuda
  ON public.donaciones_recibidas (id_ayuda);

CREATE INDEX IF NOT EXISTS idx_donaciones_entregadas_fecha
  ON public.donaciones_entregadas (fecha DESC);

CREATE INDEX IF NOT EXISTS idx_donaciones_entregadas_id_ayuda
  ON public.donaciones_entregadas (id_ayuda);

CREATE INDEX IF NOT EXISTS idx_donaciones_entregadas_id_paciente
  ON public.donaciones_entregadas (id_paciente);

-- 2. RPC para métricas del Dashboard -----------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_dashboard_metrics(
  p_periodo TEXT DEFAULT 'mensual'
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_periodo TEXT := lower(btrim(COALESCE(p_periodo, 'mensual')));
  v_dias INTEGER;
  v_ahora TIMESTAMPTZ := now();
  v_hoy DATE := (v_ahora AT TIME ZONE 'America/Caracas')::date;
  v_fecha_inicio_actual DATE;
  v_fecha_inicio_anterior DATE;
  v_ts_inicio_actual TIMESTAMPTZ;
  v_ts_inicio_anterior TIMESTAMPTZ;

  v_total_pacientes_activos BIGINT := 0;
  v_pacientes_activos_actual BIGINT := 0;
  v_pacientes_activos_anterior BIGINT := 0;
  v_recibidas_actual NUMERIC := 0;
  v_recibidas_anterior NUMERIC := 0;
  v_entregadas_actual NUMERIC := 0;
  v_entregadas_anterior NUMERIC := 0;
BEGIN
  v_dias := CASE v_periodo
    WHEN 'diario' THEN 1
    WHEN 'semanal' THEN 7
    WHEN 'mensual' THEN 30
    WHEN 'anual' THEN 365
    ELSE NULL
  END;

  IF v_dias IS NULL THEN
    RAISE EXCEPTION 'Período inválido: %. Valores permitidos: diario, semanal, mensual, anual.', p_periodo
      USING ERRCODE = '22023';
  END IF;

  v_fecha_inicio_actual := v_hoy - (v_dias - 1);
  v_fecha_inicio_anterior := v_fecha_inicio_actual - v_dias;
  v_ts_inicio_actual := v_ahora - make_interval(days => v_dias);
  v_ts_inicio_anterior := v_ahora - make_interval(days => v_dias * 2);

  SELECT
    COUNT(*) FILTER (WHERE estado = 'Activo'),
    COUNT(*) FILTER (WHERE estado = 'Activo' AND created_at >= v_ts_inicio_actual),
    COUNT(*) FILTER (
      WHERE estado = 'Activo'
        AND created_at >= v_ts_inicio_anterior
        AND created_at < v_ts_inicio_actual
    )
  INTO
    v_total_pacientes_activos,
    v_pacientes_activos_actual,
    v_pacientes_activos_anterior
  FROM public.pacientes;

  SELECT
    COALESCE(SUM(COALESCE(monto_equivalente_usd, 0)) FILTER (WHERE fecha >= v_fecha_inicio_actual), 0),
    COALESCE(
      SUM(COALESCE(monto_equivalente_usd, 0)) FILTER (
        WHERE fecha >= v_fecha_inicio_anterior
          AND fecha < v_fecha_inicio_actual
      ),
      0
    )
  INTO
    v_recibidas_actual,
    v_recibidas_anterior
  FROM public.donaciones_recibidas;

  SELECT
    COALESCE(SUM(COALESCE(monto_equivalente, 0)) FILTER (WHERE fecha >= v_fecha_inicio_actual), 0),
    COALESCE(
      SUM(COALESCE(monto_equivalente, 0)) FILTER (
        WHERE fecha >= v_fecha_inicio_anterior
          AND fecha < v_fecha_inicio_actual
      ),
      0
    )
  INTO
    v_entregadas_actual,
    v_entregadas_anterior
  FROM public.donaciones_entregadas;

  RETURN jsonb_build_object(
    'total_pacientes_activos', COALESCE(v_total_pacientes_activos, 0),
    'pacientes_activos_actual', COALESCE(v_pacientes_activos_actual, 0),
    'pacientes_activos_anterior', COALESCE(v_pacientes_activos_anterior, 0),
    'recibidas_actual', ROUND(COALESCE(v_recibidas_actual, 0)::numeric, 2),
    'recibidas_anterior', ROUND(COALESCE(v_recibidas_anterior, 0)::numeric, 2),
    'entregadas_actual', ROUND(COALESCE(v_entregadas_actual, 0)::numeric, 2),
    'entregadas_anterior', ROUND(COALESCE(v_entregadas_anterior, 0)::numeric, 2)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_dashboard_metrics(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_dashboard_metrics(TEXT) TO authenticated;

-- 3. RPC para estadísticas globales y por período de Donaciones ------------------------
CREATE OR REPLACE FUNCTION public.get_donations_stats()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_hoy DATE := (now() AT TIME ZONE 'America/Caracas')::date;
  v_rec_dia NUMERIC := 0;
  v_rec_semana NUMERIC := 0;
  v_rec_mes NUMERIC := 0;
  v_rec_ano NUMERIC := 0;
  v_rec_historico NUMERIC := 0;
  v_rec_count BIGINT := 0;

  v_ent_dia NUMERIC := 0;
  v_ent_semana NUMERIC := 0;
  v_ent_mes NUMERIC := 0;
  v_ent_ano NUMERIC := 0;
  v_ent_historico NUMERIC := 0;
  v_ent_count_dia BIGINT := 0;
  v_ent_count_semana BIGINT := 0;
  v_ent_count_mes BIGINT := 0;
  v_ent_count_ano BIGINT := 0;
  v_ent_count BIGINT := 0;
BEGIN
  SELECT
    COALESCE(SUM(COALESCE(monto_equivalente_usd, 0)) FILTER (WHERE fecha >= v_hoy), 0),
    COALESCE(SUM(COALESCE(monto_equivalente_usd, 0)) FILTER (WHERE fecha >= v_hoy - 6), 0),
    COALESCE(SUM(COALESCE(monto_equivalente_usd, 0)) FILTER (WHERE fecha >= v_hoy - 29), 0),
    COALESCE(SUM(COALESCE(monto_equivalente_usd, 0)) FILTER (WHERE fecha >= v_hoy - 364), 0),
    COALESCE(SUM(COALESCE(monto_equivalente_usd, 0)), 0),
    COUNT(*)
  INTO
    v_rec_dia,
    v_rec_semana,
    v_rec_mes,
    v_rec_ano,
    v_rec_historico,
    v_rec_count
  FROM public.donaciones_recibidas;

  SELECT
    COALESCE(SUM(COALESCE(monto_equivalente, 0)) FILTER (WHERE fecha >= v_hoy), 0),
    COALESCE(SUM(COALESCE(monto_equivalente, 0)) FILTER (WHERE fecha >= v_hoy - 6), 0),
    COALESCE(SUM(COALESCE(monto_equivalente, 0)) FILTER (WHERE fecha >= v_hoy - 29), 0),
    COALESCE(SUM(COALESCE(monto_equivalente, 0)) FILTER (WHERE fecha >= v_hoy - 364), 0),
    COALESCE(SUM(COALESCE(monto_equivalente, 0)), 0),
    COUNT(*) FILTER (WHERE fecha >= v_hoy),
    COUNT(*) FILTER (WHERE fecha >= v_hoy - 6),
    COUNT(*) FILTER (WHERE fecha >= v_hoy - 29),
    COUNT(*) FILTER (WHERE fecha >= v_hoy - 364),
    COUNT(*)
  INTO
    v_ent_dia,
    v_ent_semana,
    v_ent_mes,
    v_ent_ano,
    v_ent_historico,
    v_ent_count_dia,
    v_ent_count_semana,
    v_ent_count_mes,
    v_ent_count_ano,
    v_ent_count
  FROM public.donaciones_entregadas;

  RETURN jsonb_build_object(
    'total_recibido_monetario', ROUND(COALESCE(v_rec_historico, 0)::numeric, 2),
    'total_entregado_monetario', ROUND(COALESCE(v_ent_historico, 0)::numeric, 2),
    'total_recibidas_count', COALESCE(v_rec_count, 0),
    'total_entregadas_count', COALESCE(v_ent_count, 0),
    'por_periodo', jsonb_build_object(
      'dia', jsonb_build_object(
        'recibido_monetario', ROUND(COALESCE(v_rec_dia, 0)::numeric, 2),
        'entregado_monetario', ROUND(COALESCE(v_ent_dia, 0)::numeric, 2),
        'entregadas_count', COALESCE(v_ent_count_dia, 0)
      ),
      'semana', jsonb_build_object(
        'recibido_monetario', ROUND(COALESCE(v_rec_semana, 0)::numeric, 2),
        'entregado_monetario', ROUND(COALESCE(v_ent_semana, 0)::numeric, 2),
        'entregadas_count', COALESCE(v_ent_count_semana, 0)
      ),
      'mes', jsonb_build_object(
        'recibido_monetario', ROUND(COALESCE(v_rec_mes, 0)::numeric, 2),
        'entregado_monetario', ROUND(COALESCE(v_ent_mes, 0)::numeric, 2),
        'entregadas_count', COALESCE(v_ent_count_mes, 0)
      ),
      'ano', jsonb_build_object(
        'recibido_monetario', ROUND(COALESCE(v_rec_ano, 0)::numeric, 2),
        'entregado_monetario', ROUND(COALESCE(v_ent_ano, 0)::numeric, 2),
        'entregadas_count', COALESCE(v_ent_count_ano, 0)
      ),
      'historico', jsonb_build_object(
        'recibido_monetario', ROUND(COALESCE(v_rec_historico, 0)::numeric, 2),
        'entregado_monetario', ROUND(COALESCE(v_ent_historico, 0)::numeric, 2),
        'entregadas_count', COALESCE(v_ent_count, 0)
      )
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_donations_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_donations_stats() TO authenticated;

-- 4. RPC para Reportes de Gestión filtrados por rango de fechas ------------------------
CREATE OR REPLACE FUNCTION public.get_reports_summary(
  p_fecha_inicio DATE DEFAULT NULL,
  p_fecha_fin DATE DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_hoy DATE := (now() AT TIME ZONE 'America/Caracas')::date;
  v_total_ingresos NUMERIC := 0;
  v_total_egresos NUMERIC := 0;
  v_pacientes_beneficiados BIGINT := 0;
  v_ayudas_entregadas BIGINT := 0;
  v_pacientes_totales BIGINT := 0;

  v_financials_monthly JSONB := '[]'::jsonb;
  v_financials_monthly_by_category JSONB := '[]'::jsonb;
  v_categories_distribution JSONB := '[]'::jsonb;
  v_top_aids JSONB := '[]'::jsonb;
  v_diagnostics_demographics JSONB := '[]'::jsonb;
  v_sex_demographics JSONB := '[]'::jsonb;
  v_age_demographics JSONB := '[]'::jsonb;
BEGIN
  -- Resumen ejecutivo financiero: ingresos
  SELECT COALESCE(SUM(COALESCE(dr.monto_equivalente_usd, 0)), 0)
  INTO v_total_ingresos
  FROM public.donaciones_recibidas dr
  WHERE (p_fecha_inicio IS NULL OR dr.fecha >= p_fecha_inicio)
    AND (p_fecha_fin IS NULL OR dr.fecha <= p_fecha_fin);

  -- Resumen ejecutivo financiero y operativo: egresos
  SELECT
    COALESCE(SUM(COALESCE(de.monto_equivalente, 0)), 0),
    COUNT(DISTINCT de.id_paciente) FILTER (WHERE de.id_paciente IS NOT NULL),
    COALESCE(SUM(COALESCE(de.cantidad, 0)), 0)
  INTO
    v_total_egresos,
    v_pacientes_beneficiados,
    v_ayudas_entregadas
  FROM public.donaciones_entregadas de
  WHERE (p_fecha_inicio IS NULL OR de.fecha >= p_fecha_inicio)
    AND (p_fecha_fin IS NULL OR de.fecha <= p_fecha_fin);

  -- Serie mensual consolidada (todas las categorías)
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'mes', m.mes,
        'ingresos', ROUND(m.ingresos::numeric, 2),
        'egresos', ROUND(m.egresos::numeric, 2)
      )
      ORDER BY m.mes ASC
    ),
    '[]'::jsonb
  )
  INTO v_financials_monthly
  FROM (
    SELECT
      mov.mes,
      COALESCE(SUM(mov.ingresos), 0) AS ingresos,
      COALESCE(SUM(mov.egresos), 0) AS egresos
    FROM (
      SELECT
        to_char(dr.fecha, 'YYYY-MM') AS mes,
        COALESCE(dr.monto_equivalente_usd, 0) AS ingresos,
        0::numeric AS egresos
      FROM public.donaciones_recibidas dr
      WHERE dr.fecha IS NOT NULL
        AND (p_fecha_inicio IS NULL OR dr.fecha >= p_fecha_inicio)
        AND (p_fecha_fin IS NULL OR dr.fecha <= p_fecha_fin)
      UNION ALL
      SELECT
        to_char(de.fecha, 'YYYY-MM') AS mes,
        0::numeric AS ingresos,
        COALESCE(de.monto_equivalente, 0) AS egresos
      FROM public.donaciones_entregadas de
      WHERE de.fecha IS NOT NULL
        AND (p_fecha_inicio IS NULL OR de.fecha >= p_fecha_inicio)
        AND (p_fecha_fin IS NULL OR de.fecha <= p_fecha_fin)
    ) mov
    GROUP BY mov.mes
  ) m;

  -- Serie mensual desglosada por categoría para el filtro de FinancialsChart
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'mes', mc.mes,
        'categoria', mc.categoria,
        'ingresos', ROUND(mc.ingresos::numeric, 2),
        'egresos', ROUND(mc.egresos::numeric, 2)
      )
      ORDER BY mc.mes ASC, mc.categoria ASC NULLS LAST
    ),
    '[]'::jsonb
  )
  INTO v_financials_monthly_by_category
  FROM (
    SELECT
      mov.mes,
      mov.categoria,
      COALESCE(SUM(mov.ingresos), 0) AS ingresos,
      COALESCE(SUM(mov.egresos), 0) AS egresos
    FROM (
      SELECT
        to_char(dr.fecha, 'YYYY-MM') AS mes,
        ca.categoria AS categoria,
        COALESCE(dr.monto_equivalente_usd, 0) AS ingresos,
        0::numeric AS egresos
      FROM public.donaciones_recibidas dr
      LEFT JOIN public.catalogo_ayudas ca ON ca.id = dr.id_ayuda
      WHERE dr.fecha IS NOT NULL
        AND (p_fecha_inicio IS NULL OR dr.fecha >= p_fecha_inicio)
        AND (p_fecha_fin IS NULL OR dr.fecha <= p_fecha_fin)
      UNION ALL
      SELECT
        to_char(de.fecha, 'YYYY-MM') AS mes,
        ca.categoria AS categoria,
        0::numeric AS ingresos,
        COALESCE(de.monto_equivalente, 0) AS egresos
      FROM public.donaciones_entregadas de
      LEFT JOIN public.catalogo_ayudas ca ON ca.id = de.id_ayuda
      WHERE de.fecha IS NOT NULL
        AND (p_fecha_inicio IS NULL OR de.fecha >= p_fecha_inicio)
        AND (p_fecha_fin IS NULL OR de.fecha <= p_fecha_fin)
    ) mov
    GROUP BY mov.mes, mov.categoria
  ) mc;

  -- Egresos por categoría de ayudas
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'name', cat.categoria,
        'value', ROUND(cat.total_usd::numeric, 2)
      )
      ORDER BY cat.total_usd DESC, cat.categoria ASC
    ),
    '[]'::jsonb
  )
  INTO v_categories_distribution
  FROM (
    SELECT
      COALESCE(ca.categoria, 'Sin categoría') AS categoria,
      COALESCE(SUM(COALESCE(de.monto_equivalente, 0)), 0) AS total_usd
    FROM public.donaciones_entregadas de
    LEFT JOIN public.catalogo_ayudas ca ON ca.id = de.id_ayuda
    WHERE (p_fecha_inicio IS NULL OR de.fecha >= p_fecha_inicio)
      AND (p_fecha_fin IS NULL OR de.fecha <= p_fecha_fin)
    GROUP BY COALESCE(ca.categoria, 'Sin categoría')
  ) cat;

  -- Top 5 artículos de ayuda por volumen entregado
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'nombre', top.nombre,
        'cantidad', top.cantidad
      )
      ORDER BY top.cantidad DESC, top.nombre ASC
    ),
    '[]'::jsonb
  )
  INTO v_top_aids
  FROM (
    SELECT
      COALESCE(ca.nombre_articulo, 'Desconocido') AS nombre,
      COALESCE(SUM(COALESCE(de.cantidad, 0)), 0) AS cantidad
    FROM public.donaciones_entregadas de
    LEFT JOIN public.catalogo_ayudas ca ON ca.id = de.id_ayuda
    WHERE (p_fecha_inicio IS NULL OR de.fecha >= p_fecha_inicio)
      AND (p_fecha_fin IS NULL OR de.fecha <= p_fecha_fin)
    GROUP BY COALESCE(ca.nombre_articulo, 'Desconocido')
    ORDER BY cantidad DESC, nombre ASC
    LIMIT 5
  ) top;

  -- Total de pacientes activos
  SELECT COUNT(*)
  INTO v_pacientes_totales
  FROM public.pacientes p
  WHERE p.estado = 'Activo';

  -- Demografía de pacientes activos: diagnósticos
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'label', diag.label,
        'cantidad', diag.cantidad
      )
      ORDER BY diag.cantidad DESC, diag.label ASC
    ),
    '[]'::jsonb
  )
  INTO v_diagnostics_demographics
  FROM (
    SELECT
      COALESCE(d.nombre, 'Sin diagnóstico') AS label,
      COUNT(*) AS cantidad
    FROM public.pacientes p
    LEFT JOIN public.diagnosticos d ON d.id = p.id_diagnostico
    WHERE p.estado = 'Activo'
    GROUP BY COALESCE(d.nombre, 'Sin diagnóstico')
  ) diag;

  -- Demografía de pacientes activos: sexo
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'label', sx.label,
        'cantidad', sx.cantidad
      )
      ORDER BY sx.cantidad DESC, sx.label ASC
    ),
    '[]'::jsonb
  )
  INTO v_sex_demographics
  FROM (
    SELECT
      COALESCE(NULLIF(btrim(p.sexo), ''), 'No especificado') AS label,
      COUNT(*) AS cantidad
    FROM public.pacientes p
    WHERE p.estado = 'Activo'
    GROUP BY COALESCE(NULLIF(btrim(p.sexo), ''), 'No especificado')
  ) sx;

  -- Demografía de pacientes activos: rangos etarios
  WITH edades AS (
    SELECT
      COALESCE(
        p.edad::int,
        EXTRACT(YEAR FROM age(v_hoy, p.fecha_nacimiento))::int
      ) AS edad_calc
    FROM public.pacientes p
    WHERE p.estado = 'Activo'
      AND (p.edad IS NOT NULL OR p.fecha_nacimiento IS NOT NULL)
  ),
  conteos AS (
    SELECT
      COUNT(*) FILTER (WHERE edad_calc <= 2) AS r_0_2,
      COUNT(*) FILTER (WHERE edad_calc BETWEEN 3 AND 5) AS r_3_5,
      COUNT(*) FILTER (WHERE edad_calc BETWEEN 6 AND 12) AS r_6_12,
      COUNT(*) FILTER (WHERE edad_calc BETWEEN 13 AND 17) AS r_13_17,
      COUNT(*) FILTER (WHERE edad_calc >= 18) AS r_18_plus
    FROM edades
  )
  SELECT jsonb_build_array(
    jsonb_build_object('label', '0-2 años', 'cantidad', COALESCE(r_0_2, 0)),
    jsonb_build_object('label', '3-5 años', 'cantidad', COALESCE(r_3_5, 0)),
    jsonb_build_object('label', '6-12 años', 'cantidad', COALESCE(r_6_12, 0)),
    jsonb_build_object('label', '13-17 años', 'cantidad', COALESCE(r_13_17, 0)),
    jsonb_build_object('label', '18+ años', 'cantidad', COALESCE(r_18_plus, 0))
  )
  INTO v_age_demographics
  FROM conteos;

  RETURN jsonb_build_object(
    'summary', jsonb_build_object(
      'total_ingresos_usd', ROUND(COALESCE(v_total_ingresos, 0)::numeric, 2),
      'total_egresos_usd', ROUND(COALESCE(v_total_egresos, 0)::numeric, 2),
      'balance_neto_usd', ROUND((COALESCE(v_total_ingresos, 0) - COALESCE(v_total_egresos, 0))::numeric, 2),
      'pacientes_unicos_beneficiados', COALESCE(v_pacientes_beneficiados, 0),
      'ayudas_totales_entregadas', COALESCE(v_ayudas_entregadas, 0)
    ),
    'financials_monthly', v_financials_monthly,
    'financials_monthly_by_category', v_financials_monthly_by_category,
    'categories_distribution', v_categories_distribution,
    'top_aids', v_top_aids,
    'pacientes_totales', COALESCE(v_pacientes_totales, 0),
    'diagnostics_demographics', v_diagnostics_demographics,
    'sex_demographics', v_sex_demographics,
    'age_demographics', v_age_demographics
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_reports_summary(DATE, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_reports_summary(DATE, DATE) TO authenticated;
