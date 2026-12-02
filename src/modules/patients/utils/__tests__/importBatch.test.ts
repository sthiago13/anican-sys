import { describe, expect, it } from "vitest";
import {
  buildImportBatchPayload,
  detectImportConflicts,
  normalizeImportSummary,
} from "../importBatch";
import { type ParsedRecord, type VerifyConflictsResponse } from "../importParser";

const makeRecord = (
  index: number,
  overrides: Partial<ParsedRecord> = {},
): ParsedRecord => ({
  index,
  isValid: true,
  errors: [],
  rep: {
    cedula: "V-12345678",
    nombres: "Pedro Perez",
    telefono_1: "04121234567",
    telefono_2: null,
    residencia: "Cabudare",
  },
  pac: {
    nombres: "Juan",
    apellidos: "Perez",
    fecha_nacimiento: "2018-05-20",
    sexo: "Masculino",
    estado: "Activo",
    diagnostico: "LLA",
  },
  ...overrides,
});

describe("importBatch", () => {
  it("detecta conflictos de representantes, pacientes y diagnósticos", () => {
    const records = [
      makeRecord(1),
      makeRecord(2, {
        rep: {
          cedula: "V-12345678",
          nombres: "Pedro Perez",
          telefono_1: "04121234567",
          telefono_2: null,
          residencia: "Cabudare",
        },
        pac: {
          nombres: "Maria",
          apellidos: "Perez",
          fecha_nacimiento: "2019-06-15",
          sexo: "Femenino",
          estado: "Activo",
          diagnostico: "neuroblastoma raro",
        },
      }),
      makeRecord(3, {
        rep: {
          cedula: "E-80123456",
          nombres: "Ana Gomez",
          telefono_1: "04141111111",
          telefono_2: null,
          residencia: null,
        },
        pac: {
          nombres: "Luis",
          apellidos: "Gomez",
          fecha_nacimiento: "2017-03-10",
          sexo: "Masculino",
          estado: "Activo",
          diagnostico: "NEUROBLASTOMA RARO",
        },
      }),
    ];

    const response: VerifyConflictsResponse = {
      representantes_existentes: [
        {
          id: "rep-1",
          cedula: "V-12345678",
          nombres: "Pedro Perez Viejo",
          telefono_1: "04121234567",
          telefono_2: null,
          residencia: "Cabudare",
        },
        {
          id: "rep-2",
          cedula: "E-80123456",
          nombres: "Ana Gomez",
          telefono_1: "04141111111",
          telefono_2: null,
          residencia: null,
        },
      ],
      pacientes_conflictos: [
        {
          excelIndex: 1,
          dbData: {
            id: "pac-1",
            nombres: "Juan",
            apellidos: "Perez",
            fecha_nacimiento: "2018-05-20",
          },
        },
      ],
      diagnosticos: [
        { id: "diag-lla", nombre: "Leucemia Linfoblástica Aguda (LLA)" },
      ],
    };

    const detected = detectImportConflicts(records, response, true);

    expect(detected.repConflicts).toHaveLength(1);
    expect(detected.repConflicts[0].cedula).toBe("V-12345678");
    expect(detected.repConflicts[0].resolution).toBe("UPDATE");

    expect(detected.pacConflicts).toHaveLength(1);
    expect(detected.pacConflicts[0].excelIndex).toBe(1);
    expect(detected.pacConflicts[0].resolution).toBe("SKIP");

    expect(detected.diagConflicts).toHaveLength(1);
    expect(detected.diagConflicts[0]).toMatchObject({
      normalizedKey: "neuroblastoma raro",
      rawName: "Neuroblastoma Raro",
      count: 2,
      resolution: "MAP_EXISTING",
    });
  });

  it("construye el payload del lote con diagnósticos existentes, vinculados y nuevos", () => {
    const records = [
      makeRecord(1, {
        pac: {
          nombres: "Juan",
          apellidos: "Perez",
          fecha_nacimiento: "2018-05-20",
          sexo: "Masculino",
          estado: "Activo",
          diagnostico: "LLA",
        },
      }),
      makeRecord(2, {
        pac: {
          nombres: "Ana",
          apellidos: "Perez",
          fecha_nacimiento: "2019-05-20",
          sexo: "Femenino",
          estado: "Activo",
          diagnostico: "tumor especial",
        },
      }),
      makeRecord(3, {
        pac: {
          nombres: "Luis",
          apellidos: "Perez",
          fecha_nacimiento: "2020-05-20",
          sexo: "Masculino",
          estado: "Activo",
          diagnostico: "sarcoma nuevo",
        },
      }),
    ];

    const { batchRecords, resolutionsPayload } = buildImportBatchPayload(
      records,
      [{ id: "diag-lla", nombre: "Leucemia Linfoblástica Aguda (LLA)" }],
      [
        {
          cedula: "V-12345678",
          excelData: records[0].rep,
          dbData: {
            id: "rep-1",
            nombres: "Viejo",
            telefono_1: null,
            telefono_2: null,
            residencia: null,
          },
          resolution: "KEEP_EXISTING",
        },
      ],
      [
        {
          excelIndex: 1,
          excelData: records[0].pac,
          repCedula: "V-12345678",
          repNombres: "Pedro Perez",
          dbData: {
            id: "pac-1",
            nombres: "Juan",
            apellidos: "Perez",
            fecha_nacimiento: "2018-05-20",
          },
          resolution: "DUPLICATE",
        },
      ],
      [
        {
          normalizedKey: "tumor especial",
          rawName: "Tumor Especial",
          count: 1,
          resolution: "MAP_EXISTING",
          selectedDiagId: "diag-lla",
        },
        {
          normalizedKey: "sarcoma nuevo",
          rawName: "sarcoma nuevo",
          count: 1,
          resolution: "CREATE_NEW",
          selectedDiagId: "",
        },
      ],
    );

    expect(batchRecords[0].pac.id_diagnostico).toBe("diag-lla");
    expect(batchRecords[0].pac.nuevo_diagnostico_key).toBeNull();
    expect(batchRecords[1].pac.id_diagnostico).toBe("diag-lla");
    expect(batchRecords[1].pac.nuevo_diagnostico_key).toBeNull();
    expect(batchRecords[2].pac.id_diagnostico).toBeNull();
    expect(batchRecords[2].pac.nuevo_diagnostico_key).toBe("sarcoma nuevo");

    expect(resolutionsPayload).toEqual({
      representantes: { "V-12345678": "KEEP_EXISTING" },
      pacientes: { "1": "DUPLICATE" },
      diagnosticos_nuevos: [{ key: "sarcoma nuevo", nombre: "Sarcoma Nuevo" }],
    });
  });

  it("normaliza resúmenes parciales o nulos del RPC", () => {
    expect(normalizeImportSummary(null)).toEqual({
      repsCreados: 0,
      repsActualizados: 0,
      pacsCreados: 0,
      pacsOmitidos: 0,
      diagsCreados: 0,
    });
    expect(normalizeImportSummary({ pacsCreados: 3, diagsCreados: 1 })).toEqual(
      {
        repsCreados: 0,
        repsActualizados: 0,
        pacsCreados: 3,
        pacsOmitidos: 0,
        diagsCreados: 1,
      },
    );
  });
});
