import { createClient } from "npm:@supabase/supabase-js@2";

// Alta de usuarios del ERP. Sustituye al signUp() público desde el navegador: solo un
// Administrador (según public.perfiles) puede crear cuentas, y la cuenta de Auth y su perfil
// se crean juntos o no se crea ninguno.

const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Origin": Deno.env.get("ERP_ALLOWED_ORIGIN") ?? "*",
  "Content-Type": "application/json",
};

const ROLES = ["Administrador", "Voluntario"] as const;
type Rol = (typeof ROLES)[number];

interface NuevoUsuario {
  nombres: string;
  email: string;
  password: string;
  rol: Rol;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 72; // límite de bcrypt en Supabase Auth

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { autoRefreshToken: false, persistSession: false } },
);

function jsonResponse(body: Record<string, unknown>, status: number) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function validar(payload: unknown): NuevoUsuario | string {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return "El cuerpo de la solicitud debe ser un objeto JSON.";
  }

  const { nombres, email, password, rol } = payload as Record<string, unknown>;

  if (typeof nombres !== "string" || !nombres.trim() || nombres.trim().length > 100) {
    return "El nombre es obligatorio y no puede superar 100 caracteres.";
  }
  if (typeof email !== "string" || email.trim().length > 254 || !EMAIL_PATTERN.test(email.trim())) {
    return "El correo electrónico no es válido.";
  }
  if (typeof password !== "string" || password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
    return `La contraseña debe tener entre ${PASSWORD_MIN} y ${PASSWORD_MAX} caracteres.`;
  }
  if (typeof rol !== "string" || !ROLES.includes(rol as Rol)) {
    return "El rol debe ser Administrador o Voluntario.";
  }

  return {
    nombres: nombres.trim(),
    email: email.trim().toLowerCase(),
    password,
    rol: rol as Rol,
  };
}

async function esAdministrador(request: Request): Promise<boolean | null> {
  const token = request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return null;

  const { data: authData, error: authError } = await supabase.auth.getUser(token);
  if (authError || !authData.user) return null;

  const { data: perfil, error: perfilError } = await supabase
    .from("perfiles")
    .select("rol")
    .eq("id", authData.user.id)
    .maybeSingle();

  if (perfilError) throw perfilError;
  return perfil?.rol === "Administrador";
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "Método no permitido." }, 405);

  try {
    const autorizado = await esAdministrador(request);
    if (autorizado === null) return jsonResponse({ error: "Sesión inválida o expirada." }, 401);
    if (!autorizado) {
      return jsonResponse({ error: "Solo un Administrador puede crear usuarios." }, 403);
    }

    let payload: unknown;
    try {
      payload = await request.json();
    } catch {
      return jsonResponse({ error: "El cuerpo de la solicitud no es JSON válido." }, 400);
    }

    const nuevo = validar(payload);
    if (typeof nuevo === "string") return jsonResponse({ error: nuevo }, 400);

    const { data: created, error: createError } = await supabase.auth.admin.createUser({
      email: nuevo.email,
      password: nuevo.password,
      email_confirm: true,
      user_metadata: { nombres: nuevo.nombres },
    });

    if (createError || !created.user) {
      const code = (createError as { code?: string } | null)?.code;
      if (code === "email_exists" || /already been registered/i.test(createError?.message ?? "")) {
        return jsonResponse({ error: "Ya existe un usuario con ese correo electrónico." }, 409);
      }
      if (code === "weak_password") {
        return jsonResponse({ error: "La contraseña no cumple la política de seguridad." }, 400);
      }
      console.error("crear-usuario: createUser falló:", createError?.message);
      return jsonResponse({ error: "No se pudo crear el usuario." }, 500);
    }

    const { error: perfilError } = await supabase
      .from("perfiles")
      .insert({ id: created.user.id, nombres: nuevo.nombres, rol: nuevo.rol });

    if (perfilError) {
      console.error("crear-usuario: inserción de perfil falló:", perfilError.message);
      const { error: rollbackError } = await supabase.auth.admin.deleteUser(created.user.id);
      if (rollbackError) {
        // La cuenta queda sin perfil: no tiene acceso al ERP por RLS, pero debe borrarse a mano.
        console.error(
          `crear-usuario: no se pudo revertir el usuario ${created.user.id}:`,
          rollbackError.message,
        );
      }
      return jsonResponse({ error: "No se pudo registrar el perfil del usuario." }, 500);
    }

    return jsonResponse({ ok: true, id: created.user.id }, 201);
  } catch (error) {
    console.error("crear-usuario: error inesperado:", error);
    return jsonResponse({ error: "Error interno al crear el usuario." }, 500);
  }
});
