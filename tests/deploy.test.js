import { describe, expect, it } from 'vitest';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import request from 'supertest';
import app from '../src/app.js';

/**
 * Lê um arquivo da raiz do projeto sem carregar variáveis locais.
 * @param {string} path
 * @returns {Promise<string>}
 */
function readProjectFile(path) {
  return readFile(new URL(`../${path}`, import.meta.url), 'utf8');
}

/**
 * @returns {Promise<Record<string, any>>}
 */
async function readPackageJson() {
  return JSON.parse(await readProjectFile('package.json'));
}

/**
 * @returns {Promise<Record<string, any>>}
 */
async function readWorkflow() {
  return parse(await readProjectFile('.github/workflows/ci.yml'));
}

/**
 * @param {Record<string, any>} job
 * @returns {string[]}
 */
function runCommands(job) {
  return job.steps
    .filter((step) => typeof step.run === 'string')
    .map((step) => step.run.trim());
}

/**
 * @param {Record<string, any>} job
 * @param {string} action
 */
function findActionStep(job, action) {
  return job.steps.find((step) => step.uses?.startsWith(`${action}@`));
}

/**
 * Reserva uma porta TCP disponível para o teste do processo HTTP.
 * @returns {Promise<number>}
 */
function freePort() {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address();
      if (!address || typeof address === 'string') {
        probe.close();
        reject(new Error('Não foi possível determinar uma porta TCP livre'));
        return;
      }

      probe.close((error) => {
        if (error) reject(error);
        else resolve(address.port);
      });
    });
  });
}

describe('Deploy e configuração do projeto', () => {
  it('define os scripts existentes de inicialização, migração e validação', async () => {
    const pkg = await readPackageJson();

    expect(pkg.scripts).toMatchObject({
      start: 'node src/server.js',
      'prisma:generate': 'prisma generate',
      'prisma:deploy': 'prisma migrate deploy',
      lint: 'eslint .',
      check: 'node scripts/check-js.js',
      test: 'vitest run',
    });
    expect(pkg.engines.node).toBe('>=20');
  });

  it('executa o workflow em pull requests e pushes para main', async () => {
    const workflow = await readWorkflow();

    expect(workflow.on.pull_request.branches).toEqual(['main']);
    expect(workflow.on.push.branches).toEqual(['main']);
    expect(workflow.permissions).toEqual({ contents: 'read' });
  });

  it('configura Node e PostgreSQL temporário no job de testes', async () => {
    const workflow = await readWorkflow();
    const job = workflow.jobs.test;

    expect(job['runs-on']).toBe('ubuntu-latest');
    expect(job.strategy.matrix['node-version']).toEqual([22, 24]);
    expect(job.services.postgres.image).toBe('postgres:16');
    expect(job.services.postgres.env.POSTGRES_DB).toBe('reservaquadras_test');
    expect(job.env.TEST_DATABASE_URL).toContain('localhost:5432');
    expect(job.env.DATABASE_URL).toBe(job.env.TEST_DATABASE_URL);
    expect(job.env.DIRECT_URL).toBe(job.env.TEST_DATABASE_URL);
  });

  it('usa ações e comandos que existem na configuração do projeto', async () => {
    const [workflow, pkg] = await Promise.all([
      readWorkflow(),
      readPackageJson(),
    ]);
    const job = workflow.jobs.test;

    expect(findActionStep(job, 'actions/checkout').uses).toBe(
      'actions/checkout@v7',
    );
    expect(findActionStep(job, 'actions/setup-node').uses).toBe(
      'actions/setup-node@v7',
    );
    expect(runCommands(job)).toEqual([
      'npm ci',
      'npm run prisma:generate',
      'npm run prisma:deploy',
      'npm run lint',
      'npm run check',
      'npx tsc --noEmit',
      'npm test',
    ]);

    for (const command of runCommands(job)) {
      const match = command.match(/^npm run ([^\s]+)/);
      if (match) expect(pkg.scripts[match[1]]).toBeDefined();
    }
  });
});

describe('Smoke tests para deploy', () => {
  it('disponibiliza o health check publicamente como JSON', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toEqual({ status: 'ok' });
  });

  it('retorna o contrato JSON de erro para uma rota inexistente', async () => {
    const response = await request(app).get('/rota-inexistente');

    expect(response.status).toBe(404);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toEqual({
      success: false,
      message: 'Rota não encontrada',
    });
  });

  it('inicia a API pelo entrypoint de produção e encerra com SIGTERM', async () => {
    const pkg = await readPackageJson();
    expect(pkg.scripts.start).toBe('node src/server.js');

    const port = await freePort();
    const testDatabaseUrl = process.env.TEST_DATABASE_URL;
    if (!testDatabaseUrl) {
      throw new Error('TEST_DATABASE_URL deve estar configurada para os testes');
    }

    const child = spawn(
      process.execPath,
      ['src/server.js'],
      {
        cwd: fileURLToPath(new URL('..', import.meta.url)),
        env: {
          ...process.env,
          DATABASE_URL: testDatabaseUrl,
          DIRECT_URL: testDatabaseUrl,
          DOTENV_CONFIG_PATH: '/dev/null',
          NODE_ENV: 'test',
          PORT: String(port),
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );

    let output = '';
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      output += chunk;
    });
    child.stderr.on('data', (chunk) => {
      output += chunk;
    });

    const exited = new Promise((resolve) => {
      child.once('exit', (code) => resolve(code));
    });

    try {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          reject(new Error(`Servidor não iniciou a tempo. Saída: ${output}`));
        }, 15000);

        const checkOutput = () => {
          if (output.includes(`Servidor rodando na porta ${port}`)) {
            clearTimeout(timer);
            resolve();
          }
        };

        child.stdout.on('data', checkOutput);
        child.once('error', (error) => {
          clearTimeout(timer);
          reject(error);
        });
        child.once('exit', (code) => {
          clearTimeout(timer);
          reject(new Error(`Servidor terminou com código ${code}. Saída: ${output}`));
        });
        checkOutput();
      });

      const response = await fetch(`http://127.0.0.1:${port}/health`);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ status: 'ok' });
      expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    } finally {
      if (child.exitCode === null && child.signalCode === null) {
        child.kill('SIGTERM');
      }
    }

    expect(await exited).toBe(0);
  }, 30000);
});
