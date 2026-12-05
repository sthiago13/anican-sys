import { loadEnvFile } from "node:process";
import { createClient } from "@supabase/supabase-js";

try {
  loadEnvFile(".env.local");
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

const supabaseUrl =
  process.env.VITE_SUPABASE_URL ?? process.env.VITE_SUPABASE_URL;
const supabaseAnonKey =
  process.env.VITE_SUPABASE_ANON_KEY ?? process.env.VITE_SUPABASE_ANON_KEY;
const serviceRoleKey = process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

const required = [
  "VOLUNTEER_EMAIL",
  "VOLUNTEER_PASSWORD",
  "ADMIN_EMAIL",
  "ADMIN_PASSWORD",
];

if (!supabaseUrl) throw new Error("Falta SUPABASE_URL o VITE_SUPABASE_URL.");
if (!supabaseAnonKey)
  throw new Error("Falta SUPABASE_ANON_KEY o VITE_SUPABASE_ANON_KEY.");

for (const name of required) {
  if (!process.env[name]) throw new Error(`Falta la variable ${name}.`);
}

// El caso "usuario autenticado sin perfil" necesita una cuenta de Auth sin fila en
// public.perfiles. Con SUPABASE_SERVICE_ROLE_KEY se crea una cuenta efímera y se borra
// al terminar; sin ella deben indicarse NO_PROFILE_EMAIL y NO_PROFILE_PASSWORD.
if (
  !serviceRoleKey &&
  (!process.env.NO_PROFILE_EMAIL || !process.env.NO_PROFILE_PASSWORD)
) {
  throw new Error(
    "Falta SUPABASE_SERVICE_ROLE_KEY (cuenta efímera) o NO_PROFILE_EMAIL/NO_PROFILE_PASSWORD.",
  );
}

const clientOptions = {
  auth: { persistSession: false, autoRefreshToken: false },
};
const createTestClient = () =>
  createClient(supabaseUrl, supabaseAnonKey, clientOptions);

const RLS_DENIED = "42501";
const ERP_TABLES = [
  "perfiles",
  "representantes",
  "pacientes",
  "diagnosticos",
  "catalogo_ayudas",
  "donaciones_recibidas",
  "donaciones_entregadas",
  "tasas_cambio",
  "caja_monedas",
  "donaciones_pendientes",
  "donaciones_pendientes_historial",
];

const cleanups = [];

const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

const pass = (label) => console.log(`PASS ${label}`);

const expectError = async (label, operation) => {
  const { error } = await operation();
  assert(error, `${label}: la operación fue permitida.`);
  pass(label);
};

// Un INSERT bloqueado por RLS devuelve 42501. Se exige ese código para no aceptar como
// "denegado" un error de validación que ocultaría un permiso abierto.
const expectRlsDenied = async (label, operation) => {
  const { error } = await operation();
  assert(error, `${label}: la operación fue permitida.`);
  assert(
    error.code === RLS_DENIED,
    `${label}: se esperaba ${RLS_DENIED}, llegó ${error.code} (${error.message}).`,
  );
  pass(label);
};

// UPDATE/DELETE filtrados por RLS no fallan: afectan cero filas. Se pide la fila
// afectada con .select() y se exige que no vuelva ninguna.
const expectNoRowsAffected = async (label, operation) => {
  const { data, error } = await operation();
  assert(
    error || (Array.isArray(data) && data.length === 0),
    `${label}: la operación afectó filas.`,
  );
  pass(label);
};

const signIn = async (email, password) => {
  const client = createTestClient();
  const { data, error } = await client.auth.signInWithPassword({
    email,
    password,
  });
  if (error || !data.user) throw new Error(`No se pudo autenticar ${email}.`);
  return { client, user: data.user };
};

const createNoProfileUser = async () => {
  if (!serviceRoleKey) {
    return signIn(
      process.env.NO_PROFILE_EMAIL,
      process.env.NO_PROFILE_PASSWORD,
    );
  }

  const service = createClient(supabaseUrl, serviceRoleKey, clientOptions);
  const email = `rls-sin-perfil-${crypto.randomUUID()}@example.test`;
  const password = `${crypto.randomUUID()}Aa1!`;
  const { data, error } = await service.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error || !data.user)
    throw new Error(`No se pudo crear el usuario efímero: ${error?.message}`);
  cleanups.push(async () => {
    const { error: deleteError } = await service.auth.admin.deleteUser(
      data.user.id,
    );
    if (deleteError)
      console.error(
        `No se pudo borrar el usuario efímero: ${deleteError.message}`,
      );
  });
  return signIn(email, password);
};

const run = async () => {
  const anon = createTestClient();
  await expectError("anon no inserta donaciones pendientes", () =>
    anon.from("donaciones_pendientes").insert({
      entidad_donante: "RLS test",
      monto_o_cantidad: "1",
      moneda: "USD",
    }),
  );

  const admin = await signIn(
    process.env.ADMIN_EMAIL,
    process.env.ADMIN_PASSWORD,
  );
  const volunteer = await signIn(
    process.env.VOLUNTEER_EMAIL,
    process.env.VOLUNTEER_PASSWORD,
  );
  const noProfile = await createNoProfileUser();

  // Filas fijas creadas por el Administrador: garantizan que las tablas financieras
  // tengan datos visibles y sirven de objetivo para los UPDATE/DELETE prohibidos.
  const { data: entregada, error: entregadaError } = await admin.client
    .from("donaciones_entregadas")
    .insert({
      beneficiario_externo: "RLS test",
      moneda: "USD",
      monto_original: 0,
      observaciones: "rls",
    })
    .select("id, observaciones")
    .single();
  assert(
    !entregadaError,
    `Administrador no pudo insertar en donaciones_entregadas: ${entregadaError?.message}`,
  );
  cleanups.push(() =>
    admin.client.from("donaciones_entregadas").delete().eq("id", entregada.id),
  );
  pass("Administrador inserta en donaciones_entregadas");

  const { data: recibida, error: recibidaError } = await admin.client
    .from("donaciones_recibidas")
    .insert({
      entidad_donante: "RLS test",
      monto_o_cantidad: "0",
      moneda: "USD",
      observaciones: "rls",
    })
    .select("id, observaciones")
    .single();
  assert(
    !recibidaError,
    `Administrador no pudo insertar en donaciones_recibidas: ${recibidaError?.message}`,
  );
  cleanups.push(() =>
    admin.client.from("donaciones_recibidas").delete().eq("id", recibida.id),
  );
  pass("Administrador inserta en donaciones_recibidas");

  // --- Usuario autenticado sin fila en public.perfiles (#47) ---
  for (const table of ERP_TABLES) {
    const { data, error } = await noProfile.client
      .from(table)
      .select("*")
      .limit(5);
    assert(
      error || data.length === 0,
      `Usuario sin perfil leyó ${data?.length} filas de ${table}.`,
    );
    pass(`Usuario sin perfil no lee ${table}`);
  }

  await expectRlsDenied("Usuario sin perfil no inserta representantes", () =>
    noProfile.client
      .from("representantes")
      .insert({ cedula: `RLS-${Date.now()}`, nombres: "RLS test" }),
  );
  await expectRlsDenied("Usuario sin perfil no inserta pacientes", () =>
    noProfile.client.from("pacientes").insert({
      nombres: "RLS",
      apellidos: "Test",
      fecha_nacimiento: "2020-01-01",
    }),
  );
  await expectRlsDenied(
    "Usuario sin perfil no inserta donaciones_entregadas",
    () =>
      noProfile.client.from("donaciones_entregadas").insert({
        beneficiario_externo: "RLS test",
        moneda: "USD",
        monto_original: 0,
      }),
  );
  await expectRlsDenied("Usuario sin perfil no se crea un perfil", () =>
    noProfile.client.from("perfiles").insert({
      id: noProfile.user.id,
      nombres: "RLS test",
      rol: "Administrador",
    }),
  );
  await expectNoRowsAffected(
    "Usuario sin perfil no actualiza donaciones_entregadas",
    () =>
      noProfile.client
        .from("donaciones_entregadas")
        .update({ observaciones: "hackeado" })
        .eq("id", entregada.id)
        .select("id"),
  );
  await expectNoRowsAffected("Usuario sin perfil no actualiza pacientes", () =>
    noProfile.client
      .from("pacientes")
      .update({ estado: "Inactivo" })
      .not("id", "is", null)
      .select("id"),
  );
  await expectError("Usuario sin perfil no ajusta saldos de caja", () =>
    noProfile.client.rpc("ajustar_saldo_caja", { p_moneda: "USD", p_delta: 1 }),
  );

  // --- Voluntario (#47 / #48) ---
  const { data: volunteerProfile, error: volunteerProfileError } =
    await volunteer.client
      .from("perfiles")
      .select("rol")
      .eq("id", volunteer.user.id)
      .single();
  if (volunteerProfileError)
    throw new Error("No se pudo leer el perfil del Voluntario.");

  await expectError("Voluntario no modifica su rol", () =>
    volunteer.client
      .from("perfiles")
      .update({ rol: volunteerProfile.rol })
      .eq("id", volunteer.user.id)
      .select("id")
      .single(),
  );

  await expectError("Voluntario no aprueba donaciones", () =>
    volunteer.client.rpc("aprobar_donacion_pendiente", {
      p_id_pendiente: crypto.randomUUID(),
      p_registrado_por: volunteer.user.id,
    }),
  );

  await expectError("Voluntario no ajusta saldos de caja", () =>
    volunteer.client.rpc("ajustar_saldo_caja", { p_moneda: "USD", p_delta: 1 }),
  );

  // La matriz vigente permite al Voluntario crear y editar expedientes, pero no borrarlos.
  const { data: representante, error: representanteError } =
    await volunteer.client
      .from("representantes")
      .insert({
        cedula: `RLS-${crypto.randomUUID().slice(0, 12)}`,
        nombres: "RLS test",
      })
      .select("id")
      .single();
  assert(
    !representanteError,
    `Voluntario no pudo crear un representante: ${representanteError?.message}`,
  );
  cleanups.push(() =>
    admin.client.from("representantes").delete().eq("id", representante.id),
  );
  pass("Voluntario crea representantes");

  const { data: paciente, error: pacienteError } = await volunteer.client
    .from("pacientes")
    .insert({
      id_representante: representante.id,
      nombres: "RLS",
      apellidos: "Test",
      fecha_nacimiento: "2020-01-01",
    })
    .select("id")
    .single();
  assert(
    !pacienteError,
    `Voluntario no pudo crear un paciente: ${pacienteError?.message}`,
  );
  cleanups.push(() =>
    admin.client.from("pacientes").delete().eq("id", paciente.id),
  );
  pass("Voluntario crea pacientes");

  const { data: pacienteEditado, error: editarError } = await volunteer.client
    .from("pacientes")
    .update({ apellidos: "Test editado" })
    .eq("id", paciente.id)
    .select("id");
  assert(
    !editarError && pacienteEditado.length === 1,
    "Voluntario no pudo editar un paciente.",
  );
  pass("Voluntario edita pacientes");

  await expectNoRowsAffected("Voluntario no elimina pacientes", () =>
    volunteer.client
      .from("pacientes")
      .delete()
      .eq("id", paciente.id)
      .select("id"),
  );

  const fixtures = [
    [
      "donaciones_entregadas",
      entregada,
      { beneficiario_externo: "RLS test", moneda: "USD", monto_original: 0 },
    ],
    [
      "donaciones_recibidas",
      recibida,
      { entidad_donante: "RLS test", monto_o_cantidad: "0", moneda: "USD" },
    ],
  ];

  for (const [table, row, insertPayload] of fixtures) {
    const { data: visible, error: readError } = await volunteer.client
      .from(table)
      .select("id")
      .eq("id", row.id);
    assert(
      !readError && visible.length === 1,
      `Voluntario debería leer ${table}.`,
    );
    pass(`Voluntario lee ${table}`);

    await expectRlsDenied(`Voluntario no inserta en ${table}`, () =>
      volunteer.client.from(table).insert(insertPayload),
    );
    await expectNoRowsAffected(`Voluntario no actualiza ${table}`, () =>
      volunteer.client
        .from(table)
        .update({ observaciones: "hackeado" })
        .eq("id", row.id)
        .select("id"),
    );
    await expectNoRowsAffected(`Voluntario no elimina ${table}`, () =>
      volunteer.client.from(table).delete().eq("id", row.id).select("id"),
    );

    const { data: intact, error: intactError } = await admin.client
      .from(table)
      .select("observaciones")
      .eq("id", row.id)
      .single();
    assert(
      !intactError && intact.observaciones === row.observaciones,
      `La fila de ${table} fue alterada.`,
    );
    pass(`La fila de ${table} sigue intacta`);
  }

  // --- Administrador: acceso completo ---
  for (const [table, row] of fixtures) {
    const { data: updated, error: updateError } = await admin.client
      .from(table)
      .update({ observaciones: "rls-admin" })
      .eq("id", row.id)
      .select("id");
    assert(
      !updateError && updated.length === 1,
      `Administrador no pudo actualizar ${table}.`,
    );
    pass(`Administrador actualiza ${table}`);

    const { data: deleted, error: deleteError } = await admin.client
      .from(table)
      .delete()
      .eq("id", row.id)
      .select("id");
    assert(
      !deleteError && deleted.length === 1,
      `Administrador no pudo eliminar ${table}.`,
    );
    pass(`Administrador elimina ${table}`);
  }

  const { error: adminPendingError } = await admin.client
    .from("donaciones_pendientes")
    .select("id")
    .limit(1);
  assert(
    !adminPendingError,
    "Administrador no pudo consultar donaciones pendientes.",
  );
  pass("Administrador consulta donaciones pendientes");

  // --- RPCs de importación transaccional de pacientes (#51) ---
  const mkImportRecord = (
    index,
    cedula,
    diagFields = { id_diagnostico: null, nuevo_diagnostico_key: null },
  ) => ({
    index,
    rep: {
      cedula,
      nombres: "Representante Import Test",
      telefono_1: "04121234567",
      telefono_2: null,
      residencia: "Cabudare",
    },
    pac: {
      nombres: "Paciente",
      apellidos: "Import Test",
      fecha_nacimiento: "2018-05-20",
      sexo: "Masculino",
      estado: "Activo",
      ...diagFields,
    },
  });

  const noProfileCedula = `IMP-${crypto.randomUUID().slice(0, 12)}`;
  await expectRlsDenied(
    "Usuario sin perfil no verifica conflictos de importación",
    () =>
      noProfile.client.rpc("verificar_conflictos_importacion", {
        p_registros: [],
      }),
  );
  await expectRlsDenied("Usuario sin perfil no importa lote de pacientes", () =>
    noProfile.client.rpc("importar_pacientes_lote", {
      p_registros: [mkImportRecord(1, noProfileCedula)],
      p_resoluciones: {},
    }),
  );

  const verifyCedula = `IMP-${crypto.randomUUID().slice(0, 12)}`;
  const { data: verifyData, error: verifyError } = await volunteer.client.rpc(
    "verificar_conflictos_importacion",
    { p_registros: [mkImportRecord(1, verifyCedula)] },
  );
  assert(
    !verifyError && Array.isArray(verifyData?.diagnosticos),
    `Voluntario no pudo verificar importación: ${verifyError?.message}`,
  );
  pass("Voluntario verifica conflictos de importación");

  const volBlockedCedula = `IMP-${crypto.randomUUID().slice(0, 12)}`;
  await expectRlsDenied(
    "Voluntario no crea diagnósticos nuevos vía importar_pacientes_lote",
    () =>
      volunteer.client.rpc("importar_pacientes_lote", {
        p_registros: [
          mkImportRecord(1, volBlockedCedula, {
            id_diagnostico: null,
            nuevo_diagnostico_key: "diag nuevo rls",
          }),
        ],
        p_resoluciones: {
          diagnosticos_nuevos: [
            { key: "diag nuevo rls", nombre: "Diag Nuevo RLS" },
          ],
        },
      }),
  );
  const { data: blockedRepRows, error: blockedCheckErr } = await admin.client
    .from("representantes")
    .select("id")
    .eq("cedula", volBlockedCedula);
  assert(
    !blockedCheckErr && blockedRepRows.length === 0,
    "El representante del lote rechazado por rol quedó persistido.",
  );
  pass("Rollback verificado cuando Voluntario intenta crear diagnóstico");

  const rollbackCedula = `IMP-${crypto.randomUUID().slice(0, 12)}`;
  await expectError("Fallo a mitad del lote revierte transacción", () =>
    volunteer.client.rpc("importar_pacientes_lote", {
      p_registros: [
        mkImportRecord(1, rollbackCedula),
        mkImportRecord(2, rollbackCedula, {
          id_diagnostico: crypto.randomUUID(),
          nuevo_diagnostico_key: null,
        }),
      ],
      p_resoluciones: {},
    }),
  );
  const { data: rollbackRepRows, error: rollbackCheckErr } = await admin.client
    .from("representantes")
    .select("id")
    .eq("cedula", rollbackCedula);
  assert(
    !rollbackCheckErr && rollbackRepRows.length === 0,
    "El representante del lote fallido no fue revertido.",
  );
  pass("Rollback atómico verificado ante fallo a mitad del lote");

  const successCedula = `IMP-${crypto.randomUUID().slice(0, 12)}`;
  const existingDiagId = verifyData.diagnosticos[0]?.id ?? null;
  const { data: importRes, error: importErr } = await volunteer.client.rpc(
    "importar_pacientes_lote",
    {
      p_registros: [
        mkImportRecord(1, successCedula, {
          id_diagnostico: existingDiagId,
          nuevo_diagnostico_key: null,
        }),
      ],
      p_resoluciones: {},
    },
  );
  assert(
    !importErr && importRes?.repsCreados === 1 && importRes?.pacsCreados === 1,
    `Importación exitosa falló: ${importErr?.message ?? JSON.stringify(importRes)}`,
  );
  const { data: createdRep, error: createdRepErr } = await admin.client
    .from("representantes")
    .select("id")
    .eq("cedula", successCedula)
    .single();
  assert(
    !createdRepErr && createdRep?.id,
    "No se encontró el representante importado.",
  );
  cleanups.push(() =>
    admin.client.from("representantes").delete().eq("id", createdRep.id),
  );
  cleanups.push(() =>
    admin.client
      .from("pacientes")
      .delete()
      .eq("id_representante", createdRep.id),
  );
  pass("Importación transaccional exitosa y limpieza programada");

  // --- Edge Function crear-usuario (opcional: requiere `supabase functions serve`) ---
  if (process.env.RLS_TEST_EDGE_FUNCTIONS === "1") {
    const payload = {
      nombres: "RLS test",
      email: `rls-crear-${crypto.randomUUID()}@example.test`,
      password: `${crypto.randomUUID()}Aa1!`,
      rol: "Voluntario",
    };

    for (const [label, actor] of [
      ["Voluntario", volunteer],
      ["Usuario sin perfil", noProfile],
    ]) {
      const { error } = await actor.client.functions.invoke("crear-usuario", {
        body: payload,
      });
      assert(
        error && error.context?.status === 403,
        `${label} pudo invocar crear-usuario.`,
      );
      pass(`${label} no crea usuarios`);
    }
  }

  console.log("RLS JWT checks completed successfully.");
};

try {
  await run();
} finally {
  for (const cleanup of cleanups.reverse()) {
    try {
      await cleanup();
    } catch (error) {
      console.error("Error en limpieza:", error);
    }
  }
}
