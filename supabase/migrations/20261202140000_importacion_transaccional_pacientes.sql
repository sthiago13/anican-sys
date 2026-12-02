-- Migración: Importación masiva transaccional de pacientes y representantes (#51)
-- Reemplaza el patrón cliente de lectura completa + escrituras secuenciales por dos RPCs:
--   1. public.verificar_conflictos_importacion(p_registros JSONB)
--   2. public.importar_pacientes_lote(p_registros JSONB, p_resoluciones JSONB)
-- Ambas se ejecutan bajo SECURITY INVOKER respetando la matriz RLS de 20261129120000.

CREATE OR REPLACE FUNCTION public.verificar_conflictos_importacion(p_registros JSONB)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_cedulas TEXT[];
  v_representantes_existentes JSONB;
  v_pacientes_conflictos JSONB;
  v_diagnosticos JSONB;
BEGIN
  IF NOT public.es_usuario_autorizado() THEN
    RAISE EXCEPTION 'No tienes permisos para verificar importaciones.'
      USING ERRCODE = '42501';
  END IF;

  IF p_registros IS NULL OR jsonb_typeof(p_registros) <> 'array' THEN
    RAISE EXCEPTION 'p_registros debe ser un arreglo JSON.'
      USING ERRCODE = '22023';
  END IF;

  SELECT COALESCE(
    ARRAY_AGG(DISTINCT btrim(elem->'rep'->>'cedula')),
    ARRAY[]::TEXT[]
  )
  INTO v_cedulas
  FROM jsonb_array_elements(p_registros) AS elem
  WHERE NULLIF(btrim(COALESCE(elem->'rep'->>'cedula', '')), '') IS NOT NULL;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', r.id,
        'cedula', r.cedula,
        'nombres', r.nombres,
        'telefono_1', r.telefono_1,
        'telefono_2', r.telefono_2,
        'residencia', r.residencia
      )
    ),
    '[]'::JSONB
  )
  INTO v_representantes_existentes
  FROM public.representantes AS r
  WHERE r.cedula = ANY(v_cedulas);

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'excelIndex', sub.excel_index,
        'dbData', jsonb_build_object(
          'id', sub.id,
          'nombres', sub.nombres,
          'apellidos', sub.apellidos,
          'fecha_nacimiento', sub.fecha_nacimiento
        )
      )
      ORDER BY sub.excel_index
    ),
    '[]'::JSONB
  )
  INTO v_pacientes_conflictos
  FROM (
    SELECT DISTINCT ON ((rec->>'index')::INT)
      (rec->>'index')::INT AS excel_index,
      p.id,
      p.nombres,
      p.apellidos,
      p.fecha_nacimiento
    FROM jsonb_array_elements(p_registros) AS rec
    INNER JOIN public.representantes AS r
      ON r.cedula = btrim(rec->'rep'->>'cedula')
    INNER JOIN public.pacientes AS p
      ON p.id_representante = r.id
     AND lower(btrim(p.nombres)) = lower(btrim(rec->'pac'->>'nombres'))
     AND lower(btrim(p.apellidos)) = lower(btrim(rec->'pac'->>'apellidos'))
     AND p.fecha_nacimiento = NULLIF(btrim(COALESCE(rec->'pac'->>'fecha_nacimiento', '')), '')::DATE
    WHERE NULLIF(btrim(COALESCE(rec->>'index', '')), '') IS NOT NULL
      AND NULLIF(btrim(COALESCE(rec->'pac'->>'fecha_nacimiento', '')), '') IS NOT NULL
    ORDER BY (rec->>'index')::INT, p.created_at ASC NULLS LAST, p.id ASC
  ) AS sub;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', d.id,
        'nombre', d.nombre
      )
      ORDER BY d.nombre ASC
    ),
    '[]'::JSONB
  )
  INTO v_diagnosticos
  FROM public.diagnosticos AS d;

  RETURN jsonb_build_object(
    'representantes_existentes', v_representantes_existentes,
    'pacientes_conflictos', v_pacientes_conflictos,
    'diagnosticos', v_diagnosticos
  );
END;
$$;

COMMENT ON FUNCTION public.verificar_conflictos_importacion(JSONB) IS
  'Verifica colisiones de representantes y pacientes contra BD para un lote de importación sin descargar tablas completas.';

REVOKE ALL ON FUNCTION public.verificar_conflictos_importacion(JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verificar_conflictos_importacion(JSONB) TO authenticated;

CREATE OR REPLACE FUNCTION public.importar_pacientes_lote(
  p_registros JSONB,
  p_resoluciones JSONB DEFAULT '{}'::JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_resoluciones JSONB;
  v_diags_nuevos JSONB;
  v_reps_res JSONB;
  v_pacs_res JSONB;

  v_diag_item JSONB;
  v_diag_key TEXT;
  v_diag_nombre TEXT;
  v_diag_id UUID;
  v_new_diag_map JSONB := '{}'::JSONB;

  v_rec JSONB;
  v_rep JSONB;
  v_pac JSONB;

  v_cedula TEXT;
  v_rep_nombres TEXT;
  v_tel1 TEXT;
  v_tel2 TEXT;
  v_residencia TEXT;
  v_rep_id UUID;
  v_rep_id_map JSONB := '{}'::JSONB;

  v_rec_index TEXT;
  v_raw_diag_id TEXT;
  v_new_diag_key TEXT;
  v_pac_nombres TEXT;
  v_pac_apellidos TEXT;
  v_fecha_nac_str TEXT;
  v_fecha_nac DATE;
  v_sexo TEXT;
  v_estado TEXT;

  v_reps_creados INT := 0;
  v_reps_actualizados INT := 0;
  v_pacs_creados INT := 0;
  v_pacs_omitidos INT := 0;
  v_diags_creados INT := 0;
BEGIN
  -- Validaciones previas antes de cualquier escritura
  IF NOT public.es_usuario_autorizado() THEN
    RAISE EXCEPTION 'No tienes permisos para importar pacientes.'
      USING ERRCODE = '42501';
  END IF;

  IF p_registros IS NULL OR jsonb_typeof(p_registros) <> 'array' OR jsonb_array_length(p_registros) = 0 THEN
    RAISE EXCEPTION 'p_registros debe ser un arreglo JSON no vacío.'
      USING ERRCODE = '22023';
  END IF;

  v_resoluciones := COALESCE(p_resoluciones, '{}'::JSONB);
  IF jsonb_typeof(v_resoluciones) <> 'object' THEN
    RAISE EXCEPTION 'p_resoluciones debe ser un objeto JSON.'
      USING ERRCODE = '22023';
  END IF;

  v_diags_nuevos := COALESCE(v_resoluciones->'diagnosticos_nuevos', '[]'::JSONB);
  IF jsonb_typeof(v_diags_nuevos) <> 'array' THEN
    RAISE EXCEPTION 'diagnosticos_nuevos debe ser un arreglo JSON.'
      USING ERRCODE = '22023';
  END IF;

  v_reps_res := COALESCE(v_resoluciones->'representantes', '{}'::JSONB);
  IF jsonb_typeof(v_reps_res) <> 'object' THEN
    RAISE EXCEPTION 'representantes en p_resoluciones debe ser un objeto JSON.'
      USING ERRCODE = '22023';
  END IF;

  v_pacs_res := COALESCE(v_resoluciones->'pacientes', '{}'::JSONB);
  IF jsonb_typeof(v_pacs_res) <> 'object' THEN
    RAISE EXCEPTION 'pacientes en p_resoluciones debe ser un objeto JSON.'
      USING ERRCODE = '22023';
  END IF;

  IF jsonb_array_length(v_diags_nuevos) > 0 AND NOT public.es_administrador() THEN
    RAISE EXCEPTION 'Solo los administradores pueden crear diagnósticos nuevos durante la importación.'
      USING ERRCODE = '42501';
  END IF;

  -- Paso 1: Diagnósticos nuevos
  FOR v_diag_item IN SELECT value FROM jsonb_array_elements(v_diags_nuevos)
  LOOP
    IF jsonb_typeof(v_diag_item) <> 'object' THEN
      RAISE EXCEPTION 'Cada diagnóstico nuevo debe ser un objeto JSON.'
        USING ERRCODE = '22023';
    END IF;

    v_diag_key := btrim(COALESCE(v_diag_item->>'key', ''));
    v_diag_nombre := btrim(COALESCE(v_diag_item->>'nombre', ''));

    IF v_diag_key = '' OR v_diag_nombre = '' THEN
      RAISE EXCEPTION 'Cada diagnóstico nuevo requiere key y nombre no vacíos.'
        USING ERRCODE = '22023';
    END IF;

    IF char_length(v_diag_nombre) > 100 THEN
      RAISE EXCEPTION 'El nombre del diagnóstico "%" supera los 100 caracteres.', v_diag_nombre
        USING ERRCODE = '22001';
    END IF;

    SELECT d.id INTO v_diag_id
    FROM public.diagnosticos AS d
    WHERE lower(btrim(d.nombre)) = lower(v_diag_nombre)
    LIMIT 1;

    IF NOT FOUND THEN
      INSERT INTO public.diagnosticos (nombre, descripcion)
      VALUES (v_diag_nombre, 'Creado automáticamente vía Importador')
      RETURNING id INTO v_diag_id;
      v_diags_creados := v_diags_creados + 1;
    END IF;

    v_new_diag_map := v_new_diag_map || jsonb_build_object(v_diag_key, v_diag_id::TEXT);
  END LOOP;

  -- Paso 2: Representantes (deduplicados por cédula manteniendo primera aparición)
  FOR v_rec IN SELECT value FROM jsonb_array_elements(p_registros)
  LOOP
    IF jsonb_typeof(v_rec) <> 'object' OR jsonb_typeof(v_rec->'rep') <> 'object' THEN
      RAISE EXCEPTION 'Cada registro debe incluir un objeto rep válido.'
        USING ERRCODE = '22023';
    END IF;

    v_rep := v_rec->'rep';
    v_cedula := btrim(COALESCE(v_rep->>'cedula', ''));

    IF v_cedula = '' THEN
      RAISE EXCEPTION 'La cédula del representante es obligatoria.'
        USING ERRCODE = '22023';
    END IF;

    IF v_rep_id_map ? v_cedula THEN
      CONTINUE;
    END IF;

    IF char_length(v_cedula) > 20 THEN
      RAISE EXCEPTION 'La cédula "%" supera los 20 caracteres.', v_cedula
        USING ERRCODE = '22001';
    END IF;

    v_rep_nombres := btrim(COALESCE(v_rep->>'nombres', ''));
    IF v_rep_nombres = '' THEN
      RAISE EXCEPTION 'El nombre del representante (%) es obligatorio.', v_cedula
        USING ERRCODE = '22023';
    END IF;
    IF char_length(v_rep_nombres) > 100 THEN
      RAISE EXCEPTION 'El nombre del representante "%" supera los 100 caracteres.', v_rep_nombres
        USING ERRCODE = '22001';
    END IF;

    v_tel1 := NULLIF(btrim(COALESCE(v_rep->>'telefono_1', '')), '');
    IF v_tel1 IS NOT NULL AND char_length(v_tel1) > 20 THEN
      RAISE EXCEPTION 'El teléfono 1 del representante (%) supera los 20 caracteres.', v_cedula
        USING ERRCODE = '22001';
    END IF;

    v_tel2 := NULLIF(btrim(COALESCE(v_rep->>'telefono_2', '')), '');
    IF v_tel2 IS NOT NULL AND char_length(v_tel2) > 20 THEN
      RAISE EXCEPTION 'El teléfono 2 del representante (%) supera los 20 caracteres.', v_cedula
        USING ERRCODE = '22001';
    END IF;

    v_residencia := NULLIF(btrim(COALESCE(v_rep->>'residencia', '')), '');

    SELECT r.id INTO v_rep_id
    FROM public.representantes AS r
    WHERE r.cedula = v_cedula
    FOR UPDATE;

    IF FOUND THEN
      IF COALESCE(v_reps_res->>v_cedula, 'KEEP_EXISTING') = 'UPDATE' THEN
        UPDATE public.representantes
        SET nombres = v_rep_nombres,
            telefono_1 = v_tel1,
            telefono_2 = v_tel2,
            residencia = v_residencia
        WHERE id = v_rep_id;
        v_reps_actualizados := v_reps_actualizados + 1;
      END IF;
    ELSE
      INSERT INTO public.representantes (
        cedula,
        nombres,
        telefono_1,
        telefono_2,
        residencia
      )
      VALUES (
        v_cedula,
        v_rep_nombres,
        v_tel1,
        v_tel2,
        v_residencia
      )
      RETURNING id INTO v_rep_id;
      v_reps_creados := v_reps_creados + 1;
    END IF;

    v_rep_id_map := v_rep_id_map || jsonb_build_object(v_cedula, v_rep_id::TEXT);
  END LOOP;

  -- Paso 3: Pacientes
  FOR v_rec IN SELECT value FROM jsonb_array_elements(p_registros)
  LOOP
    v_rec_index := btrim(COALESCE(v_rec->>'index', ''));

    IF v_rec_index <> '' AND COALESCE(v_pacs_res->>v_rec_index, 'IMPORT') = 'SKIP' THEN
      v_pacs_omitidos := v_pacs_omitidos + 1;
      CONTINUE;
    END IF;

    IF jsonb_typeof(v_rec->'pac') <> 'object' THEN
      RAISE EXCEPTION 'Cada registro debe incluir un objeto pac válido.'
        USING ERRCODE = '22023';
    END IF;

    v_cedula := btrim(COALESCE(v_rec->'rep'->>'cedula', ''));
    v_rep_id := (v_rep_id_map->>v_cedula)::UUID;
    v_pac := v_rec->'pac';

    v_raw_diag_id := NULLIF(btrim(COALESCE(v_pac->>'id_diagnostico', '')), '');
    v_new_diag_key := NULLIF(btrim(COALESCE(v_pac->>'nuevo_diagnostico_key', '')), '');

    IF v_raw_diag_id IS NOT NULL THEN
      BEGIN
        v_diag_id := v_raw_diag_id::UUID;
      EXCEPTION WHEN invalid_text_representation THEN
        RAISE EXCEPTION 'El identificador de diagnóstico "%" no es un UUID válido.', v_raw_diag_id
          USING ERRCODE = '22023';
      END;

      IF NOT EXISTS (SELECT 1 FROM public.diagnosticos AS d WHERE d.id = v_diag_id) THEN
        RAISE EXCEPTION 'El diagnóstico con ID "%" no existe en el catálogo.', v_diag_id
          USING ERRCODE = '23503';
      END IF;
    ELSIF v_new_diag_key IS NOT NULL THEN
      IF NOT (v_new_diag_map ? v_new_diag_key) THEN
        RAISE EXCEPTION 'Falta la definición del diagnóstico nuevo "%".', v_new_diag_key
          USING ERRCODE = '22023';
      END IF;
      v_diag_id := (v_new_diag_map->>v_new_diag_key)::UUID;
    ELSE
      v_diag_id := NULL;
    END IF;

    v_pac_nombres := btrim(COALESCE(v_pac->>'nombres', ''));
    IF v_pac_nombres = '' OR char_length(v_pac_nombres) > 100 THEN
      RAISE EXCEPTION 'El nombre del paciente (%) debe tener entre 1 y 100 caracteres.', COALESCE(v_rec_index, '?')
        USING ERRCODE = '22023';
    END IF;

    v_pac_apellidos := btrim(COALESCE(v_pac->>'apellidos', ''));
    IF v_pac_apellidos = '' OR char_length(v_pac_apellidos) > 100 THEN
      RAISE EXCEPTION 'El apellido del paciente (%) debe tener entre 1 y 100 caracteres.', COALESCE(v_rec_index, '?')
        USING ERRCODE = '22023';
    END IF;

    v_fecha_nac_str := NULLIF(btrim(COALESCE(v_pac->>'fecha_nacimiento', '')), '');
    IF v_fecha_nac_str IS NULL THEN
      RAISE EXCEPTION 'La fecha de nacimiento del paciente (%) es obligatoria.', COALESCE(v_rec_index, '?')
        USING ERRCODE = '22023';
    END IF;
    v_fecha_nac := v_fecha_nac_str::DATE;

    v_sexo := NULLIF(btrim(COALESCE(v_pac->>'sexo', '')), '');
    IF v_sexo IS NOT NULL AND v_sexo NOT IN ('Masculino', 'Femenino') THEN
      RAISE EXCEPTION 'Sexo inválido para paciente (%): "%".', COALESCE(v_rec_index, '?'), v_sexo
        USING ERRCODE = '22023';
    END IF;

    v_estado := COALESCE(NULLIF(btrim(COALESCE(v_pac->>'estado', '')), ''), 'Activo');
    IF v_estado NOT IN ('Activo', 'Inactivo', 'Fallecido') THEN
      RAISE EXCEPTION 'Estado inválido para paciente (%): "%".', COALESCE(v_rec_index, '?'), v_estado
        USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.pacientes (
      id_representante,
      nombres,
      apellidos,
      fecha_nacimiento,
      sexo,
      estado,
      id_diagnostico
    )
    VALUES (
      v_rep_id,
      v_pac_nombres,
      v_pac_apellidos,
      v_fecha_nac,
      v_sexo,
      v_estado,
      v_diag_id
    );

    v_pacs_creados := v_pacs_creados + 1;
  END LOOP;

  RETURN jsonb_build_object(
    'repsCreados', v_reps_creados,
    'repsActualizados', v_reps_actualizados,
    'pacsCreados', v_pacs_creados,
    'pacsOmitidos', v_pacs_omitidos,
    'diagsCreados', v_diags_creados
  );
END;
$$;

COMMENT ON FUNCTION public.importar_pacientes_lote(JSONB, JSONB) IS
  'Importa un lote de representantes y pacientes de forma atómica y transaccional.';

REVOKE ALL ON FUNCTION public.importar_pacientes_lote(JSONB, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.importar_pacientes_lote(JSONB, JSONB) TO authenticated;
