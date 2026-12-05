export interface ExcelRow {
  cedula_representante?: string | number;
  nombres_representante?: string;
  telefono_1_representante?: string | number;
  telefono_2_representante?: string | number;
  residencia_representante?: string;
  nombres_paciente?: string;
  apellidos_paciente?: string;
  fecha_nacimiento_paciente?: string | number | Date;
  sexo_paciente?: string;
  estado_paciente?: string;
  diagnostico_paciente?: string;
}

export interface ParsedRecord {
  index: number;
  isValid: boolean;
  errors: string[];
  rep: {
    cedula: string;
    nombres: string;
    telefono_1: string | null;
    telefono_2: string | null;
    residencia: string | null;
  };
  pac: {
    nombres: string;
    apellidos: string;
    fecha_nacimiento: string;
    sexo: string | null;
    estado: "Activo" | "Inactivo" | "Fallecido";
    diagnostico: string | null;
  };
}

export interface RepresentativeConflict {
  cedula: string;
  excelData: ParsedRecord["rep"];
  dbData: {
    id: string;
    nombres: string;
    telefono_1: string | null;
    telefono_2: string | null;
    residencia: string | null;
  };
  resolution: "UPDATE" | "KEEP_EXISTING";
}

export interface PatientConflict {
  excelIndex: number;
  excelData: ParsedRecord["pac"];
  repCedula: string;
  repNombres: string;
  dbData: {
    id: string;
    nombres: string;
    apellidos: string;
    fecha_nacimiento: string;
  };
  resolution: "SKIP" | "DUPLICATE";
}

export interface DiagnosisConflict {
  normalizedKey: string;
  rawName: string;
  count: number;
  resolution: "MAP_EXISTING" | "CREATE_NEW";
  selectedDiagId: string;
}

export interface DbDiagnosisOption {
  id: string;
  nombre: string;
}

export interface VerifyConflictsResponse {
  representantes_existentes: Array<{
    id: string;
    cedula: string;
    nombres: string;
    telefono_1: string | null;
    telefono_2: string | null;
    residencia: string | null;
  }>;
  pacientes_conflictos: Array<{
    excelIndex: number;
    dbData: {
      id: string;
      nombres: string;
      apellidos: string;
      fecha_nacimiento: string;
    };
  }>;
  diagnosticos: DbDiagnosisOption[];
}

export interface ImportBatchRecordPayload {
  index: number;
  rep: ParsedRecord["rep"];
  pac: {
    nombres: string;
    apellidos: string;
    fecha_nacimiento: string;
    sexo: string | null;
    estado: ParsedRecord["pac"]["estado"];
    id_diagnostico: string | null;
    nuevo_diagnostico_key: string | null;
  };
}

export interface ImportBatchResolutionsPayload {
  representantes: Record<string, "UPDATE" | "KEEP_EXISTING">;
  pacientes: Record<string, "SKIP" | "DUPLICATE">;
  diagnosticos_nuevos: Array<{ key: string; nombre: string }>;
}

export interface ImportSummary {
  repsCreados: number;
  repsActualizados: number;
  pacsCreados: number;
  pacsOmitidos: number;
  diagsCreados: number;
}

export const TEMPLATE_HEADERS: readonly string[] = [
  "Apellidos Paciente",
  "Nombres Paciente",
  "Diagnóstico",
  "Fecha Nacimiento",
  "Sexo",
  "Teléfono 1",
  "Teléfono 2",
  "Nombre Representante",
  "Cédula Representante",
  "Residencia",
];

export const TEMPLATE_SAMPLE_ROWS: readonly (readonly string[])[] = [
  [
    "Pérez Gómez",
    "Juan José",
    "Leucemia Linfoblástica Aguda (LLA)",
    "2018-05-20",
    "Masculino",
    "04121234567",
    "02517654321",
    "Pedro Pérez",
    "V-12345678",
    "Cabudare, Edo. Lara",
  ],
  [
    "Rodríguez",
    "Sofía Victoria",
    "Retinoblastoma",
    "2016-11-02",
    "",
    "04149876543",
    "",
    "María Rodríguez",
    "V-87654321",
    "San Cristóbal, Edo. Táchira",
  ],
];

export const normalizeTextKey = (value: string): string =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[.,()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export const toTitleCase = (value: string): string =>
  value
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");

export const DIAGNOSIS_ALIASES: Record<string, string> = {
  lla: "leucemia linfoblastica aguda lla",
  "l l a": "leucemia linfoblastica aguda lla",
  leucemia: "leucemia linfoblastica aguda lla",
  "leucemia linfoblastica aguda": "leucemia linfoblastica aguda lla",
  lma: "leucemia mieloide aguda lma",
  mieloide: "leucemia mieloide aguda lma",
  "leucemia mieloide": "leucemia mieloide aguda lma",
  "leucemia mieloide aguda": "leucemia mieloide aguda lma",
  hodking: "linfoma de hodgkin",
  hodgkin: "linfoma de hodgkin",
  "linfoma hodgkin": "linfoma de hodgkin",
  "linfoma no hodking": "linfoma no hodgkin",
  retino: "retinoblastoma",
  ret: "retinoblastoma",
  "tumor de willms": "tumor de wilms nefroblastoma",
  "tumor de wilms": "tumor de wilms nefroblastoma",
  wilms: "tumor de wilms nefroblastoma",
  nefroblastoma: "tumor de wilms nefroblastoma",
};

export const HEADER_TO_FIELD: Record<string, keyof ExcelRow> = {
  "apellidos paciente": "apellidos_paciente",
  apellidos_paciente: "apellidos_paciente",
  apellidos: "apellidos_paciente",
  "nombres paciente": "nombres_paciente",
  nombres_paciente: "nombres_paciente",
  nombres: "nombres_paciente",
  diagnostico: "diagnostico_paciente",
  "diagnostico paciente": "diagnostico_paciente",
  diagnostico_paciente: "diagnostico_paciente",
  "fecha nacimiento": "fecha_nacimiento_paciente",
  fecha_nacimiento_paciente: "fecha_nacimiento_paciente",
  "fecha nac": "fecha_nacimiento_paciente",
  sexo: "sexo_paciente",
  sexo_paciente: "sexo_paciente",
  "sexo paciente": "sexo_paciente",
  estado: "estado_paciente",
  estado_paciente: "estado_paciente",
  "estado paciente": "estado_paciente",
  "telefono 1": "telefono_1_representante",
  telefono_1_representante: "telefono_1_representante",
  "telefono 1 representante": "telefono_1_representante",
  telefono: "telefono_1_representante",
  "telefono 2": "telefono_2_representante",
  telefono_2_representante: "telefono_2_representante",
  "telefono 2 representante": "telefono_2_representante",
  telefono_1: "telefono_2_representante",
  "nombre representante": "nombres_representante",
  "nombres representante": "nombres_representante",
  nombres_representante: "nombres_representante",
  representante: "nombres_representante",
  "cedula representante": "cedula_representante",
  cedula_representante: "cedula_representante",
  cedula: "cedula_representante",
  residencia: "residencia_representante",
  residencia_representante: "residencia_representante",
  "residencia representante": "residencia_representante",
};

export const resolveHeaderField = (
  rawHeader: unknown,
): keyof ExcelRow | undefined => {
  const headerStr = String(rawHeader ?? "").trim();
  if (!headerStr) return undefined;
  const normalizedKey = normalizeTextKey(headerStr).replace(/_/g, " ");
  return (
    HEADER_TO_FIELD[normalizedKey] ?? HEADER_TO_FIELD[headerStr.toLowerCase()]
  );
};

export const parseMatrixRows = (matrix: unknown[][]): ExcelRow[] | null => {
  if (matrix.length === 0) {
    return [];
  }

  const headerRow = matrix[0] || [];
  const colFieldMap = new Map<number, keyof ExcelRow>();
  const usedFields = new Set<keyof ExcelRow>();

  headerRow.forEach((cell, colIdx) => {
    let field = resolveHeaderField(cell);
    if (!field) return;

    // Si hay dos columnas llamadas "Teléfono", asignar la segunda a telefono_2
    if (field === "telefono_1_representante" && usedFields.has(field)) {
      field = "telefono_2_representante";
    }

    if (!usedFields.has(field)) {
      colFieldMap.set(colIdx, field);
      usedFields.add(field);
    }
  });

  if (colFieldMap.size < 3) {
    return null;
  }

  const rows: ExcelRow[] = [];
  for (let i = 1; i < matrix.length; i++) {
    const row = matrix[i] || [];
    const isEmptyRow = row.every(
      (cell) => cell === null || cell === undefined || String(cell).trim() === "",
    );
    if (isEmptyRow) {
      break;
    }

    const mapped: ExcelRow = {};
    colFieldMap.forEach((field, colIdx) => {
      const val = row[colIdx];
      if (val !== undefined && val !== null && val !== "") {
        if (field === "fecha_nacimiento_paciente" && val instanceof Date) {
          mapped[field] = val;
        } else if (
          field === "fecha_nacimiento_paciente" ||
          field === "cedula_representante" ||
          field === "telefono_1_representante" ||
          field === "telefono_2_representante"
        ) {
          mapped[field] = typeof val === "number" ? val : String(val);
        } else {
          mapped[field] = String(val);
        }
      }
    });
    rows.push(mapped);
  }

  return rows;
};

export const parseExcelDate = (
  val: string | number | Date | undefined,
): string => {
  if (val === undefined || val === null || val === "") return "";

  // Usar getters UTC para evitar desfase de zona horaria (ej. UTC-4 en Venezuela)
  if (val instanceof Date) {
    if (Number.isNaN(val.getTime())) return "";
    const y = val.getUTCFullYear();
    const m = String(val.getUTCMonth() + 1).padStart(2, "0");
    const d = String(val.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  if (typeof val === "number") {
    if (!Number.isFinite(val)) return "";
    const date = new Date(Date.UTC(1899, 11, 30) + Math.round(val * 86400000));
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, "0");
    const d = String(date.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  const strVal = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(strVal)) {
    return strVal;
  }

  const slashMatch = strVal.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slashMatch) {
    const [, d, m, y] = slashMatch;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }

  const hyphenMatch = strVal.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (hyphenMatch) {
    const [, d, m, y] = hyphenMatch;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }

  const spaceDateMatch = strVal.match(/^(\d{1,2})[/-](\d{1,2})\s+(\d{4})$/);
  if (spaceDateMatch) {
    const [, d, m, y] = spaceDateMatch;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }

  return strVal;
};

export const isValidCalendarDate = (isoDate: string): boolean => {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() + 1 !== month ||
    utcDate.getUTCDate() !== day
  ) {
    return false;
  }

  const now = new Date();
  const todayUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  return utcDate.getTime() <= todayUtc;
};

export const extractCedulaDigits = (value: string): string =>
  value.replace(/\D/g, "");

export const validateAndNormalizeRows = (rows: ExcelRow[]): ParsedRecord[] =>
  rows.map((row, idx) => {
    const errors: string[] = [];
    const cedula = String(row.cedula_representante ?? "").trim();
    const nombresRepRaw = String(row.nombres_representante ?? "").trim();
    const nombresRep = toTitleCase(nombresRepRaw);
    const telefono1 = String(row.telefono_1_representante ?? "").trim();
    const telefono2 = row.telefono_2_representante
      ? String(row.telefono_2_representante).trim() || null
      : null;
    const nombresPacRaw = String(row.nombres_paciente ?? "").trim();
    const nombresPac = toTitleCase(nombresPacRaw);
    const apellidosPacRaw = String(row.apellidos_paciente ?? "").trim();
    const apellidosPac = toTitleCase(apellidosPacRaw);
    const diagnosticoPac = String(row.diagnostico_paciente ?? "").trim();
    const fechaNac = parseExcelDate(row.fecha_nacimiento_paciente);

    if (!cedula) {
      errors.push("Cédula de representante requerida.");
    } else if (!extractCedulaDigits(cedula)) {
      errors.push(
        "Cédula de representante inválida: debe contener un número de cédula.",
      );
    } else if (cedula.length > 20) {
      errors.push("Cédula de representante no debe exceder 20 caracteres.");
    }

    if (!nombresRepRaw) errors.push("Nombre de representante requerido.");
    else if (nombresRep.length > 100)
      errors.push("Nombre de representante no debe exceder 100 caracteres.");

    if (!telefono1) errors.push("Teléfono 1 requerido.");
    else if (telefono1.length > 20)
      errors.push("Teléfono 1 no debe exceder 20 caracteres.");

    if (telefono2 && telefono2.length > 20)
      errors.push("Teléfono 2 no debe exceder 20 caracteres.");

    if (!apellidosPacRaw) errors.push("Apellido del paciente requerido.");
    else if (apellidosPac.length > 100)
      errors.push("Apellido del paciente no debe exceder 100 caracteres.");

    if (!nombresPacRaw) errors.push("Nombre del paciente requerido.");
    else if (nombresPac.length > 100)
      errors.push("Nombre del paciente no debe exceder 100 caracteres.");

    if (!diagnosticoPac) errors.push("Diagnóstico del paciente requerido.");
    else if (diagnosticoPac.length > 100)
      errors.push("Diagnóstico no debe exceder 100 caracteres.");

    if (!fechaNac) {
      errors.push("Fecha de nacimiento del paciente requerida.");
    } else if (!isValidCalendarDate(fechaNac)) {
      errors.push(
        `Fecha de nacimiento inválida: '${fechaNac}'. Use YYYY-MM-DD válida y no futura.`,
      );
    }

    let sexo = String(row.sexo_paciente ?? "").trim();
    if (sexo) {
      const sexLower = sexo.toLowerCase();
      if (sexLower.startsWith("m")) sexo = "Masculino";
      else if (sexLower.startsWith("f")) sexo = "Femenino";
      else {
        errors.push(`Sexo inválido: '${sexo}'. Debe ser Masculino o Femenino.`);
      }
    } else {
      sexo = "";
    }

    let estado = String(row.estado_paciente ?? "").trim();
    if (estado) {
      const estLower = estado.toLowerCase();
      if (estLower.startsWith("act")) estado = "Activo";
      else if (estLower.startsWith("inac")) estado = "Inactivo";
      else if (estLower.startsWith("fall")) estado = "Fallecido";
      else {
        errors.push(
          `Estado inválido: '${estado}'. Debe ser Activo, Inactivo o Fallecido.`,
        );
        estado = "Activo";
      }
    } else {
      estado = "Activo";
    }

    return {
      index: idx + 1,
      isValid: errors.length === 0,
      errors,
      rep: {
        cedula,
        nombres: nombresRep,
        telefono_1: telefono1 || null,
        telefono_2: telefono2,
        residencia: row.residencia_representante
          ? toTitleCase(String(row.residencia_representante)) || null
          : null,
      },
      pac: {
        nombres: nombresPac,
        apellidos: apellidosPac,
        fecha_nacimiento: fechaNac,
        sexo: sexo || null,
        estado: estado as ParsedRecord["pac"]["estado"],
        diagnostico: diagnosticoPac || null,
      },
    };
  });

export const resolveDiagnosisId = (
  rawDiag: string | null | undefined,
  diagsNormalizedMap: Map<string, string>,
): string | null => {
  if (!rawDiag) return null;
  const normKey = normalizeTextKey(rawDiag);
  if (!normKey) return null;
  const aliasTarget = DIAGNOSIS_ALIASES[normKey];
  return (
    diagsNormalizedMap.get(normKey) ??
    (aliasTarget ? diagsNormalizedMap.get(aliasTarget) : undefined) ??
    null
  );
};
