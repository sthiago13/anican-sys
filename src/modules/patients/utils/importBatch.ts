import {
  TEMPLATE_HEADERS,
  TEMPLATE_SAMPLE_ROWS,
  normalizeTextKey,
  parseMatrixRows,
  resolveDiagnosisId,
  toTitleCase,
  validateAndNormalizeRows,
  type DbDiagnosisOption,
  type DiagnosisConflict,
  type ImportBatchRecordPayload,
  type ImportBatchResolutionsPayload,
  type ImportSummary,
  type ParsedRecord,
  type PatientConflict,
  type RepresentativeConflict,
  type VerifyConflictsResponse,
} from "./importParser";

export const MAX_IMPORT_FILE_SIZE_BYTES = 10 * 1024 * 1024;

export const INITIAL_IMPORT_SUMMARY: ImportSummary = {
  repsCreados: 0,
  repsActualizados: 0,
  pacsCreados: 0,
  pacsOmitidos: 0,
  diagsCreados: 0,
};

export interface DetectedImportConflicts {
  diagList: DbDiagnosisOption[];
  repConflicts: RepresentativeConflict[];
  pacConflicts: PatientConflict[];
  diagConflicts: DiagnosisConflict[];
}

export interface BuiltImportBatchPayload {
  batchRecords: ImportBatchRecordPayload[];
  resolutionsPayload: ImportBatchResolutionsPayload;
}

class ImportFileValidationError extends Error {}

export const downloadImportTemplate = async (): Promise<void> => {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");

  const headerRow = TEMPLATE_HEADERS.map((header) => ({
    value: header,
    type: String,
    fontWeight: "bold" as const,
  }));

  // Todo se escribe como String para preservar ceros a la izquierda en teléfonos, cédulas y fechas
  const sampleRows = TEMPLATE_SAMPLE_ROWS.map((row) =>
    row.map((cell) => ({
      value: cell,
      type: String,
    })),
  );

  const columns = TEMPLATE_HEADERS.map((header, colIdx) => {
    const maxSampleLen = TEMPLATE_SAMPLE_ROWS.reduce(
      (max, row) => Math.max(max, (row[colIdx] ?? "").length),
      header.length,
    );
    return { width: Math.min(Math.max(maxSampleLen + 3, 14), 40) };
  });

  await writeXlsxFile([headerRow, ...sampleRows], {
    sheet: "Plantilla Importación",
    columns,
  }).toFile("plantilla_importacion_anican.xlsx");
};

export const readImportExcelFile = async (
  file: File,
): Promise<ParsedRecord[]> => {
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith(".xls")) {
    throw new ImportFileValidationError(
      "El formato antiguo .xls no es compatible. Abre el archivo en Excel y guárdalo como Libro de Excel (.xlsx).",
    );
  }
  if (!lowerName.endsWith(".xlsx")) {
    throw new ImportFileValidationError(
      "Formato de archivo inválido. Por favor selecciona un archivo Excel (.xlsx).",
    );
  }
  if (file.size > MAX_IMPORT_FILE_SIZE_BYTES) {
    throw new ImportFileValidationError(
      "El archivo excede el tamaño máximo permitido (10 MB).",
    );
  }

  let matrix: unknown[][];
  try {
    const { readSheet } = await import("read-excel-file/browser");
    matrix = await readSheet(file);
  } catch (err) {
    console.error(err);
    throw new ImportFileValidationError(
      "Ocurrió un error leyendo el archivo Excel. Asegúrate de que sea un archivo .xlsx válido.",
    );
  }

  const rows = parseMatrixRows(matrix);
  if (rows === null) {
    throw new ImportFileValidationError(
      "No se encontraron encabezados válidos en la hoja de Excel.",
    );
  }
  if (rows.length === 0) {
    throw new ImportFileValidationError(
      "No se encontraron registros debajo de los encabezados.",
    );
  }

  return validateAndNormalizeRows(rows);
};

export const detectImportConflicts = (
  validRecords: ParsedRecord[],
  response: VerifyConflictsResponse,
  canManageCatalogs: boolean,
): DetectedImportConflicts => {
  const diagList = response.diagnosticos ?? [];

  const diagsNormalizedMap = new Map<string, string>();
  diagList.forEach((d) =>
    diagsNormalizedMap.set(normalizeTextKey(d.nombre), d.id),
  );

  const repsMap = new Map(
    (response.representantes_existentes ?? []).map((r) => [r.cedula, r]),
  );
  const pacConflictMap = new Map(
    (response.pacientes_conflictos ?? []).map((c) => [c.excelIndex, c.dbData]),
  );

  const repConflicts: RepresentativeConflict[] = [];
  const pacConflicts: PatientConflict[] = [];
  const diagConflictsMap = new Map<string, DiagnosisConflict>();
  const processedCedulas = new Set<string>();

  validRecords.forEach((record) => {
    if (record.pac.diagnostico) {
      const normKey = normalizeTextKey(record.pac.diagnostico);
      const matchedId = resolveDiagnosisId(
        record.pac.diagnostico,
        diagsNormalizedMap,
      );

      if (!matchedId) {
        const existing = diagConflictsMap.get(normKey);
        if (existing) {
          existing.count += 1;
        } else {
          const defaultResolution = !canManageCatalogs
            ? "MAP_EXISTING"
            : diagList.length > 0
              ? "MAP_EXISTING"
              : "CREATE_NEW";

          diagConflictsMap.set(normKey, {
            normalizedKey: normKey,
            rawName: toTitleCase(record.pac.diagnostico),
            count: 1,
            resolution: defaultResolution,
            selectedDiagId: "",
          });
        }
      }
    }

    const repCedula = record.rep.cedula;
    const existingRep = repsMap.get(repCedula);

    if (existingRep && !processedCedulas.has(repCedula)) {
      processedCedulas.add(repCedula);
      const hasDiff =
        existingRep.nombres !== record.rep.nombres ||
        (existingRep.telefono_1 || "") !== (record.rep.telefono_1 || "") ||
        (existingRep.telefono_2 || "") !== (record.rep.telefono_2 || "") ||
        (existingRep.residencia || "") !== (record.rep.residencia || "");

      if (hasDiff) {
        repConflicts.push({
          cedula: repCedula,
          excelData: record.rep,
          dbData: {
            id: existingRep.id,
            nombres: existingRep.nombres,
            telefono_1: existingRep.telefono_1,
            telefono_2: existingRep.telefono_2,
            residencia: existingRep.residencia,
          },
          resolution: "UPDATE",
        });
      }
    }

    const pacMatch = pacConflictMap.get(record.index);
    if (pacMatch) {
      pacConflicts.push({
        excelIndex: record.index,
        excelData: record.pac,
        repCedula,
        repNombres: record.rep.nombres,
        dbData: pacMatch,
        resolution: "SKIP",
      });
    }
  });

  return {
    diagList,
    repConflicts,
    pacConflicts,
    diagConflicts: Array.from(diagConflictsMap.values()),
  };
};

export const buildImportBatchPayload = (
  validRecords: ParsedRecord[],
  activeCatalog: DbDiagnosisOption[],
  repConflicts: RepresentativeConflict[],
  pacConflicts: PatientConflict[],
  diagConflicts: DiagnosisConflict[],
): BuiltImportBatchPayload => {
  const diagsNormalizedMap = new Map<string, string>();
  activeCatalog.forEach((d) =>
    diagsNormalizedMap.set(normalizeTextKey(d.nombre), d.id),
  );

  const mappedDiagIds = new Map<string, string>();
  const newDiagKeys = new Set<string>();
  const diagnosticosNuevos: Array<{ key: string; nombre: string }> = [];

  for (const conflict of diagConflicts) {
    if (conflict.resolution === "MAP_EXISTING" && conflict.selectedDiagId) {
      mappedDiagIds.set(conflict.normalizedKey, conflict.selectedDiagId);
    } else if (
      conflict.resolution === "CREATE_NEW" &&
      !newDiagKeys.has(conflict.normalizedKey)
    ) {
      newDiagKeys.add(conflict.normalizedKey);
      diagnosticosNuevos.push({
        key: conflict.normalizedKey,
        nombre: toTitleCase(conflict.rawName),
      });
    }
  }

  const batchRecords: ImportBatchRecordPayload[] = validRecords.map((r) => {
    const normKey = r.pac.diagnostico
      ? normalizeTextKey(r.pac.diagnostico)
      : "";
    const existingDiagId = resolveDiagnosisId(
      r.pac.diagnostico,
      diagsNormalizedMap,
    );
    const resolvedDiagId =
      existingDiagId ??
      (normKey ? (mappedDiagIds.get(normKey) ?? null) : null);
    const nuevoDiagKey =
      !resolvedDiagId && normKey && newDiagKeys.has(normKey) ? normKey : null;

    return {
      index: r.index,
      rep: r.rep,
      pac: {
        nombres: r.pac.nombres,
        apellidos: r.pac.apellidos,
        fecha_nacimiento: r.pac.fecha_nacimiento,
        sexo: r.pac.sexo,
        estado: r.pac.estado,
        id_diagnostico: resolvedDiagId,
        nuevo_diagnostico_key: nuevoDiagKey,
      },
    };
  });

  const repResolutions: Record<string, "UPDATE" | "KEEP_EXISTING"> = {};
  repConflicts.forEach((c) => {
    repResolutions[c.cedula] = c.resolution;
  });

  const pacResolutions: Record<string, "SKIP" | "DUPLICATE"> = {};
  pacConflicts.forEach((c) => {
    pacResolutions[String(c.excelIndex)] = c.resolution;
  });

  return {
    batchRecords,
    resolutionsPayload: {
      representantes: repResolutions,
      pacientes: pacResolutions,
      diagnosticos_nuevos: diagnosticosNuevos,
    },
  };
};

export const normalizeImportSummary = (data: unknown): ImportSummary => {
  const summary = data as Partial<ImportSummary> | null;
  return {
    repsCreados: summary?.repsCreados ?? 0,
    repsActualizados: summary?.repsActualizados ?? 0,
    pacsCreados: summary?.pacsCreados ?? 0,
    pacsOmitidos: summary?.pacsOmitidos ?? 0,
    diagsCreados: summary?.diagsCreados ?? 0,
  };
};
