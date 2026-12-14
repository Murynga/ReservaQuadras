import { readdir, stat } from "node:fs/promises";
import { spawn } from "node:child_process";
import path from "node:path";

const raizes = ["src", "scripts", "tests"];
const arquivosExtra = ["vitest.config.js", "eslint.config.js"];

async function encontrarArquivosJavaScript(caminho) {
  const informacoes = await stat(caminho);
  if (informacoes.isFile()) {
    return caminho.endsWith(".js") ? [caminho] : [];
  }

  const entradas = await readdir(caminho);
  const arquivos = await Promise.all(
    entradas.map((entrada) => encontrarArquivosJavaScript(path.join(caminho, entrada))),
  );
  return arquivos.flat();
}

const arquivos = (
  await Promise.all([
    ...raizes.map((raiz) => encontrarArquivosJavaScript(raiz)),
    ...arquivosExtra.map((arquivo) => encontrarArquivosJavaScript(arquivo)),
  ])
).flat();

for (const arquivo of arquivos) {
  await new Promise((resolve, reject) => {
    const processo = spawn(process.execPath, ["--check", arquivo], {
      stdio: "inherit",
    });
    processo.on("error", reject);
    processo.on("exit", (codigo) => {
      if (codigo === 0) {
        resolve();
      } else {
        reject(new Error(`Falha na validação sintática: ${arquivo}`));
      }
    });
  });
}
