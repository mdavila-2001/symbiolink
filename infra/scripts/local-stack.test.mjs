import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildComposeArgs,
  buildRunnerInvocation,
  findAvailableRunners,
  parseAction,
  parseEnvText,
  resolveDockerInvocation,
  toWslPath,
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

describe("toWslPath & buildRunnerInvocation", () => {
  it("converts Windows drive paths into WSL mount paths", () => {
    assert.equal(toWslPath("D:\\symbiolink\\infra\\scripts\\verify.mjs"), "/mnt/d/symbiolink/infra/scripts/verify.mjs");
    assert.equal(toWslPath("/mnt/d/symbiolink"), "/mnt/d/symbiolink");
  });

  it("uses native node when docker runs natively and delegates to WSL node when docker runs in WSL2", () => {
    const nativeInv = buildRunnerInvocation({ command: "docker", prefixArgs: [] }, "/repo/runner.mjs", "/repo");
    assert.equal(nativeInv.command, process.execPath);
    assert.deepEqual(nativeInv.args, ["/repo/runner.mjs"]);

    const wslInv = buildRunnerInvocation(
      { command: "wsl", prefixArgs: ["docker"] },
      "D:\\repo\\infra\\scripts\\verify.mjs",
      "D:\\repo",
    );
    assert.equal(wslInv.command, "wsl");
    assert.equal(wslInv.args[0], "-e");
    assert.equal(wslInv.args[1], "bash");
    assert.equal(wslInv.args[2], "-lc");
    assert.equal(wslInv.args[4], "--");
    assert.equal(wslInv.args[5], "/mnt/d/repo");
    assert.equal(wslInv.args[6], "/mnt/d/repo/infra/scripts/verify.mjs");
  });
});
