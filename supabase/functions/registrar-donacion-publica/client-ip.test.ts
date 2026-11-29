// Pruebas de la resolución de IP del donante (issue #49).
// Usan `node:test` y `node:assert/strict`, que funcionan tanto en Deno como en Node 22.6+:
//   deno test supabase/functions/registrar-donacion-publica/
//   node --test supabase/functions/registrar-donacion-publica/client-ip.test.ts
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  CLIENT_IP_HEADER,
  getConnectionIp,
  isValidIp,
  isValidIpv4,
  isValidIpv6,
  MIN_PROXY_SECRET_LENGTH,
  PROXY_SECRET_HEADER,
  resolveClientIp,
  timingSafeEqualStrings,
} from "./client-ip.ts";

const SECRET = "s".repeat(MIN_PROXY_SECRET_LENGTH);

function headers(init: Record<string, string>) {
  return new Headers(init);
}

describe("isValidIpv4", () => {
  for (const ip of ["0.0.0.0", "8.8.8.8", "190.202.1.20", "255.255.255.255"]) {
    it(`acepta ${ip}`, () => assert.equal(isValidIpv4(ip), true));
  }
  for (const ip of ["", "256.1.1.1", "1.2.3", "1.2.3.4.5", "01.2.3.4", "1.2.3.-4", "1.2.3.4 ", "a.b.c.d", "1..3.4"]) {
    it(`rechaza ${JSON.stringify(ip)}`, () => assert.equal(isValidIpv4(ip), false));
  }
});

describe("isValidIpv6", () => {
  for (
    const ip of [
      "::",
      "::1",
      "2001:db8::1",
      "2001:0db8:0000:0000:0000:ff00:0042:8329",
      "fe80::1:2:3:4",
      "::ffff:192.0.2.128",
      "2001:DB8::ABCD",
      "1:2:3:4:5:6:7::",
    ]
  ) {
    it(`acepta ${ip}`, () => assert.equal(isValidIpv6(ip), true));
  }
  for (
    const ip of [
      "",
      ":",
      ":::",
      "2001:db8:::1",
      "1::2::3",
      "12345::1",
      "1:2:3:4:5:6:7:8:9",
      "1:2:3:4:5:6:7",
      "g::1",
      "fe80::1%eth0",
      "[::1]",
      "::ffff:999.0.0.1",
      "1:2:3:4:5:6:7:8::",
      ":1:2:3:4:5:6:7",
    ]
  ) {
    it(`rechaza ${JSON.stringify(ip)}`, () => assert.equal(isValidIpv6(ip), false));
  }
});

describe("isValidIp", () => {
  it("rechaza valores excesivamente largos", () => {
    assert.equal(isValidIp(`::${"a".repeat(100)}`), false);
  });
  it("rechaza cadenas arbitrarias", () => {
    assert.equal(isValidIp("donante-123"), false);
    assert.equal(isValidIp("1.2.3.4, 5.6.7.8"), false);
  });
});

describe("timingSafeEqualStrings", () => {
  it("es verdadero para cadenas iguales", async () => {
    assert.equal(await timingSafeEqualStrings(SECRET, SECRET), true);
  });
  it("es falso para cadenas distintas de igual longitud", async () => {
    assert.equal(await timingSafeEqualStrings(SECRET, `${SECRET.slice(0, -1)}x`), false);
  });
  it("es falso para cadenas de distinta longitud", async () => {
    assert.equal(await timingSafeEqualStrings(SECRET, `${SECRET}s`), false);
    assert.equal(await timingSafeEqualStrings(SECRET, ""), false);
  });
});

describe("getConnectionIp", () => {
  it("prioriza cf-connecting-ip", () => {
    assert.equal(
      getConnectionIp(headers({ "cf-connecting-ip": "1.1.1.1", "x-real-ip": "2.2.2.2", "x-forwarded-for": "3.3.3.3" })),
      "1.1.1.1",
    );
  });
  it("usa x-real-ip si no hay cf-connecting-ip", () => {
    assert.equal(getConnectionIp(headers({ "x-real-ip": "2.2.2.2", "x-forwarded-for": "3.3.3.3" })), "2.2.2.2");
  });
  it("usa el primer valor de x-forwarded-for", () => {
    assert.equal(getConnectionIp(headers({ "x-forwarded-for": " 3.3.3.3 , 4.4.4.4" })), "3.3.3.3");
  });
  it("devuelve unknown sin cabeceras", () => {
    assert.equal(getConnectionIp(headers({})), "unknown");
  });
});

describe("resolveClientIp", () => {
  const vercelEgress = { "x-forwarded-for": "76.76.21.21" };

  it("usa la IP reenviada cuando el secreto del proxy coincide", async () => {
    const result = await resolveClientIp(
      headers({ ...vercelEgress, [PROXY_SECRET_HEADER]: SECRET, [CLIENT_IP_HEADER]: "190.202.1.20" }),
      SECRET,
    );
    assert.deepEqual(result, { ip: "190.202.1.20", source: "proxy" });
  });

  it("normaliza IPv6 reenviada a minúsculas", async () => {
    const result = await resolveClientIp(
      headers({ ...vercelEgress, [PROXY_SECRET_HEADER]: SECRET, [CLIENT_IP_HEADER]: " 2001:DB8::ABCD " }),
      SECRET,
    );
    assert.deepEqual(result, { ip: "2001:db8::abcd", source: "proxy" });
  });

  it("dos donantes distintos vía proxy obtienen orígenes distintos", async () => {
    const a = await resolveClientIp(
      headers({ ...vercelEgress, [PROXY_SECRET_HEADER]: SECRET, [CLIENT_IP_HEADER]: "190.202.1.20" }),
      SECRET,
    );
    const b = await resolveClientIp(
      headers({ ...vercelEgress, [PROXY_SECRET_HEADER]: SECRET, [CLIENT_IP_HEADER]: "186.14.7.9" }),
      SECRET,
    );
    assert.notEqual(a.ip, b.ip);
  });

  it("ignora la IP reenviada sin secreto (cliente externo que intenta falsificarla)", async () => {
    const result = await resolveClientIp(headers({ ...vercelEgress, [CLIENT_IP_HEADER]: "9.9.9.9" }), SECRET);
    assert.deepEqual(result, { ip: "76.76.21.21", source: "connection" });
  });

  it("ignora la IP reenviada con secreto incorrecto", async () => {
    const result = await resolveClientIp(
      headers({ ...vercelEgress, [PROXY_SECRET_HEADER]: `${SECRET.slice(0, -1)}x`, [CLIENT_IP_HEADER]: "9.9.9.9" }),
      SECRET,
    );
    assert.deepEqual(result, { ip: "76.76.21.21", source: "connection", reason: "invalid_secret" });
  });

  it("ignora la IP reenviada si DONATION_PROXY_SECRET no está configurado", async () => {
    for (const configured of [undefined, ""]) {
      const result = await resolveClientIp(
        headers({ ...vercelEgress, [PROXY_SECRET_HEADER]: "", [CLIENT_IP_HEADER]: "9.9.9.9" }),
        configured,
      );
      assert.deepEqual(result, { ip: "76.76.21.21", source: "connection" });
    }
  });

  it("ignora la IP reenviada si el secreto configurado es demasiado corto", async () => {
    const weak = "corto";
    const result = await resolveClientIp(
      headers({ ...vercelEgress, [PROXY_SECRET_HEADER]: weak, [CLIENT_IP_HEADER]: "9.9.9.9" }),
      weak,
    );
    assert.deepEqual(result, { ip: "76.76.21.21", source: "connection", reason: "weak_secret" });
  });

  it("ignora una IP reenviada inválida aunque el secreto sea correcto", async () => {
    for (const bogus of ["", "no-es-ip", "1.2.3.4, 5.6.7.8", "999.1.1.1"]) {
      const result = await resolveClientIp(
        headers({ ...vercelEgress, [PROXY_SECRET_HEADER]: SECRET, [CLIENT_IP_HEADER]: bogus }),
        SECRET,
      );
      assert.deepEqual(result, { ip: "76.76.21.21", source: "connection", reason: "invalid_client_ip" });
    }
  });

  it("no expone el secreto en el resultado", async () => {
    const result = await resolveClientIp(
      headers({ ...vercelEgress, [PROXY_SECRET_HEADER]: "otro-secreto-cualquiera-de-32-caracteres!", [CLIENT_IP_HEADER]: "9.9.9.9" }),
      SECRET,
    );
    assert.equal(JSON.stringify(result).includes(SECRET), false);
    assert.equal(JSON.stringify(result).includes("otro-secreto"), false);
  });
});
