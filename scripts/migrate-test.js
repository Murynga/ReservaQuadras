import { existsSync, readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { parse } from "dotenv";

const caminhoEnvTeste = path.resolve(".env.test");

if (!existsSync(caminhoEnvTeste)) {
  console.error(
    "Erro: arquivo .env.test não encontrado. Copie .env.test.example para .env.test e configure a branch de testes do Neon.",
  );
  process.exit(1);
}

const valores = parse(readFileSync(caminhoEnvTeste));
const testDatabaseUrl = valores.TEST_DATABASE_URL?.trim();
const testDirectUrl = valores.TEST_DIRECT_URL?.trim();

const faltantes = [
  !testDatabaseUrl ? "TEST_DATABASE_URL" : null,
  !testDirectUrl ? "TEST_DIRECT_URL" : null,
].filter(Boolean);

if (faltantes.length > 0) {
  console.error(
    `Erro: variáveis ausentes em .env.test: ${faltantes.join(", ")}. Configure ambas com URLs da branch de testes do Neon.`,
  );
  process.exit(1);
}

const prismaCli = fileURLToPath(
  new URL("../node_modules/prisma/build/index.js", import.meta.url),
);

const processo = spawn(
  process.execPath,
  [prismaCli, "migrate", "deploy"],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      DATABASE_URL: testDatabaseUrl,
      DIRECT_URL: testDirectUrl,
    },
  },
);

processo.on("error", (erro) => {
  console.error(`Erro ao iniciar o Prisma: ${erro.message}`);
  process.exit(1);
});

processo.on("exit", (codigo) => {
  process.exitCode = codigo ?? 1;
});
