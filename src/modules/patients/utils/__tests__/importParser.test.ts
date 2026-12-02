import { describe, expect, it } from "vitest";
import {
  TEMPLATE_HEADERS,
  TEMPLATE_SAMPLE_ROWS,
  extractCedulaDigits,
  isValidCalendarDate,
  normalizeTextKey,
  parseExcelDate,
  parseMatrixRows,
  resolveDiagnosisId,
  toTitleCase,
  validateAndNormalizeRows,
} from "../importParser";

describe("importParser", () => {
  it("maneja Date UTC sin desfase horario", () => {
    const utcDate = new Date("2018-05-20T00:00:00.000Z");
    expect(parseExcelDate(utcDate)).toBe("2018-05-20");
  });

  it("maneja seriales Excel y formatos de texto de la plantilla #45", () => {
    // 43240 días desde 1899-12-30 en UTC = 2018-05-20
    expect(parseExcelDate(43240)).toBe("2018-05-20");
    expect(parseExcelDate("2018-05-20")).toBe("2018-05-20");
    expect(parseExcelDate("20/05/2018")).toBe("2018-05-20");
    expect(parseExcelDate("2-11-2016")).toBe("2016-11-02");
    expect(parseExcelDate("05/03 2020")).toBe("2020-03-05");
    expect(parseExcelDate("05-03 2020")).toBe("2020-03-05");
  });

  it("rechaza fechas imposibles, anteriores a 1900 y futuras", () => {
    expect(isValidCalendarDate("2020-02-29")).toBe(true);
    expect(isValidCalendarDate("2020-02-31")).toBe(false);
    expect(isValidCalendarDate("2021-02-29")).toBe(false);
    expect(isValidCalendarDate("1899-12-31")).toBe(false);
    expect(isValidCalendarDate("2099-01-01")).toBe(false);
    expect(isValidCalendarDate("no-es-fecha")).toBe(false);
  });

  it("valida fechas imposibles, futuras y longitudes VARCHAR de BD", () => {
    const validBase = {
      cedula_representante: "V-12345678",
      nombres_representante: "  pedro perez  ",
      telefono_1_representante: "04121234567",
      telefono_2_representante: "02517654321",
      residencia_representante: "cabudare",
      nombres_paciente: "juan jose",
      apellidos_paciente: "perez gomez",
      fecha_nacimiento_paciente: new Date("2018-05-20T00:00:00.000Z"),
      sexo_paciente: "M",
      estado_paciente: "Activo",
      diagnostico_paciente: "LLA",
    };

    const [ok] = validateAndNormalizeRows([validBase]);
    expect(ok.isValid).toBe(true);
    expect(ok.rep.nombres).toBe("Pedro Perez");
    expect(ok.pac.fecha_nacimiento).toBe("2018-05-20");
    expect(ok.pac.sexo).toBe("Masculino");

    const invalidCases = [
      { ...validBase, cedula_representante: "V-1234567890123456789" },
      { ...validBase, telefono_1_representante: "1".repeat(21) },
      { ...validBase, telefono_2_representante: "2".repeat(21) },
      { ...validBase, nombres_representante: "a".repeat(101) },
      { ...validBase, nombres_paciente: "b".repeat(101) },
      { ...validBase, apellidos_paciente: "c".repeat(101) },
      { ...validBase, diagnostico_paciente: "d".repeat(101) },
      { ...validBase, fecha_nacimiento_paciente: "2020-02-31" },
      { ...validBase, fecha_nacimiento_paciente: "2099-05-01" },
    ];

    const results = validateAndNormalizeRows(invalidCases);
    for (const res of results) {
      expect(res.isValid).toBe(false);
      expect(res.errors.length).toBeGreaterThanOrEqual(1);
    }
  });

  it("preserva plantilla #45, doble Teléfono y corte por fila vacía", () => {
    const matrix = [
      [
        "Apellidos Paciente",
        "Nombres Paciente",
        "Diagnóstico",
        "Fecha Nacimiento",
        "Sexo",
        "Teléfono",
        "Teléfono",
        "Nombre Representante",
        "Cédula Representante",
        "Residencia",
      ],
      [
        "Pérez Gómez",
        "Juan José",
        "LLA",
        new Date("2018-05-20T00:00:00.000Z"),
        "Masculino",
        "04121234567",
        "02517654321",
        "Pedro Pérez",
        "V-12345678",
        "Cabudare",
      ],
      [null, null, "", null, null, null, null, null, null, null],
      [
        "No Debe Leerse",
        "Despues Vacia",
        "Retinoblastoma",
        "2019-01-01",
        "Femenino",
        "04140000000",
        "",
        "Tutor Ignorado",
        "V-99999999",
        "Caracas",
      ],
    ];

    const rows = parseMatrixRows(matrix);
    expect(rows).not.toBeNull();
    expect(rows).toHaveLength(1);
    expect(rows?.[0].telefono_1_representante).toBe("04121234567");
    expect(rows?.[0].telefono_2_representante).toBe("02517654321");
    expect(rows?.[0].apellidos_paciente).toBe("Pérez Gómez");

    const templateMatrix = [
      [...TEMPLATE_HEADERS],
      ...TEMPLATE_SAMPLE_ROWS.map((r) => [...r]),
    ];
    const templateRows = parseMatrixRows(templateMatrix);
    expect(templateRows).not.toBeNull();
    expect(templateRows).toHaveLength(2);
    const parsedTemplate = validateAndNormalizeRows(templateRows ?? []);
    expect(parsedTemplate.every((r) => r.isValid)).toBe(true);
  });

  it("resuelve alias oficiales de diagnósticos (LLA, hodking, wilms)", () => {
    const catalog = [
      { id: "id-lla", nombre: "Leucemia Linfoblástica Aguda (LLA)" },
      { id: "id-hodgkin", nombre: "Linfoma de Hodgkin" },
      { id: "id-wilms", nombre: "Tumor de Wilms (Nefroblastoma)" },
    ];

    const normMap = new Map(
      catalog.map((d) => [normalizeTextKey(d.nombre), d.id]),
    );

    expect(resolveDiagnosisId("LLA", normMap)).toBe("id-lla");
    expect(resolveDiagnosisId("hodking", normMap)).toBe("id-hodgkin");
    expect(resolveDiagnosisId("wilms", normMap)).toBe("id-wilms");
    expect(resolveDiagnosisId("No Existente", normMap)).toBeNull();
    expect(toTitleCase("  maria   rodriguez ")).toBe("Maria Rodriguez");
  });

  it("valida que la cédula tenga dígitos tras limpiar texto y conserva el texto original", () => {
    expect(extractCedulaDigits("C.I. V-12.345.678")).toBe("12345678");
    expect(extractCedulaDigits("Colombiana 1090456789")).toBe("1090456789");
    expect(extractCedulaDigits("C.I. V-")).toBe("");
    expect(extractCedulaDigits("Extranjera")).toBe("");

    const validBase = {
      nombres_representante: "Pedro Perez",
      telefono_1_representante: "04121234567",
      nombres_paciente: "Juan",
      apellidos_paciente: "Perez",
      fecha_nacimiento_paciente: "2018-05-20",
      diagnostico_paciente: "LLA",
    };

    const validCedulas = [
      { input: "  V-12345678  ", expected: "V-12345678" },
      { input: "E-80123456", expected: "E-80123456" },
      { input: "C.I. V-12.345.678", expected: "C.I. V-12.345.678" },
      { input: "Col 1090456789", expected: "Col 1090456789" },
      { input: "12345678 (Col)", expected: "12345678 (Col)" },
      { input: "V-1", expected: "V-1" },
      { input: "5", expected: "5" },
      { input: 12345678, expected: "12345678" },
    ];

    const validResults = validateAndNormalizeRows(
      validCedulas.map((c) => ({ ...validBase, cedula_representante: c.input })),
    );
    validResults.forEach((res, idx) => {
      expect(res.isValid).toBe(true);
      expect(res.rep.cedula).toBe(validCedulas[idx].expected);
    });

    const invalidCedulas = [
      "",
      "   ",
      "V-",
      "V- ",
      "E-",
      "C.I.",
      "C.I. V-",
      "CI:",
      "Extranjera",
      "Colombiana",
      "No tiene",
      "---",
      "Sin cedula registrada (pendiente)",
    ];

    const invalidResults = validateAndNormalizeRows(
      invalidCedulas.map((c) => ({ ...validBase, cedula_representante: c })),
    );
    invalidResults.forEach((res, idx) => {
      expect(res.isValid).toBe(false);
      if (invalidCedulas[idx].trim() === "") {
        expect(res.errors).toContain("Cédula de representante requerida.");
      } else {
        expect(res.errors).toContain(
          "Cédula de representante inválida: debe contener un número de cédula.",
        );
      }
    });
  });
});
