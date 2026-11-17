import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildComposeArgs,
  findAvailableRunners,
  parseAction,
  parseEnvText,
  resolveDockerInvocation,
} from "./local-stack.mjs";

describe("parseAction", () => {
  it("accepts all supported stack subcommands", () => {
    for (const action of ["up", "seed", "verify", "down", "status"]) {
      assert.equal(parseAction([action]), action);
    }
    assert.equal(parseAction([]), "status");
  });

  it("rejects unknown commands or extra positional args", () => {
    assert.throws(() => parseAction(["destroy"]), /Accion invalida/);
    assert.throws(() => parseAction(["up", "extra"]), /Accion invalida/);
  });
});

describe("buildComposeArgs", () => {
  it("always merges base compose, e2e compose, e2e.env and --profile apps", () => {
    assert.deepEqual(buildComposeArgs(["up", "-d"]), [
      "compose",
      "--env-file",
      "infra/docker/e2e.env",
      "-f",
      "infra/docker/docker-compose.yml",
      "-f",
      "infra/docker/docker-compose.e2e.yml",
      "--profile",
      "apps",
      "up",
      "-d",
    ]);
  });
});

describe("resolveDockerInvocation", () => {
  it("prefers direct docker when available", () => {
    const picked = resolveDockerInvocation("linux", (bin) => bin === "docker");
    assert.deepEqual(picked, { command: "docker", prefixArgs: [] });
  });

  it("falls back to wsl docker on win32 when docker is only inside WSL2", () => {
    const picked = resolveDockerInvocation("win32", (bin) => bin === "wsl");
    assert.deepEqual(picked, { command: "wsl", prefixArgs: ["docker"] });
  });

  it("throws when neither host nor WSL docker responds", () => {
    assert.throws(() => resolveDockerInvocation("win32", () => false), /Docker no responde/);
  });
});

describe("findAvailableRunners", () => {
  it("returns only existing sprint runners in chronological order", () => {
    const present = findAvailableRunners("/scripts", (p) => p.endsWith("01-e2e.mjs") || p.endsWith("05-e2e.mjs"));
    assert.deepEqual(present, ["verify-sprint-01-e2e.mjs", "verify-sprint-05-e2e.mjs"]);
  });
});

describe("parseEnvText", () => {
  it("ignores comments and parses KEY=VALUE lines", () => {
    const parsed = parseEnvText("# comment\nE2E_ADMIN_EMAIL=admin@symbiolink.local\n\nPORT=3000");
    assert.deepEqual(parsed, { E2E_ADMIN_EMAIL: "admin@symbiolink.local", PORT: "3000" });
  });
});
