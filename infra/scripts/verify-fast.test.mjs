import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildWslPythonScript,
  parseFastArgs,
  resolveJdk27Home,
  resolvePythonExecutable,
  runInPool,
  toWslPath,
} from "./verify-fast.mjs";

describe("parseFastArgs", () => {
  it("uses concurrency 4 by default and parses --concurrency and --service", () => {
    const defaults = parseFastArgs([]);
    assert.equal(defaults.concurrency, 4);
    assert.equal(defaults.services.size, 0);

    const custom = parseFastArgs(["--concurrency", "2", "--service", "ms-identity", "--service", "web-client"]);
    assert.equal(custom.concurrency, 2);
    assert.deepEqual([...custom.services], ["ms-identity", "web-client"]);
  });

  it("rejects invalid concurrency or unknown flags", () => {
    assert.throws(() => parseFastArgs(["--concurrency", "0"]), /entero >= 1/);
    assert.throws(() => parseFastArgs(["--bogus"]), /Argumento invalido/);
  });
});

describe("resolveJdk27Home", () => {
  it("prefers JDK27_HOME or JAVA_HOME containing 27, otherwise checks ~/.jdks", () => {
    assert.equal(resolveJdk27Home({ JDK27_HOME: "/jdks/27" }, () => true, () => []), "/jdks/27");
    assert.equal(resolveJdk27Home({ JAVA_HOME: "/jdks/openjdk-27" }, () => true, () => []), "/jdks/openjdk-27");
    const picked = resolveJdk27Home({ JAVA_HOME: "/jdks/17" }, () => true, () => [".hidden-27", "openjdk-27"]);
    assert.equal(picked?.endsWith("openjdk-27"), true);
  });
});

describe("toWslPath & buildWslPythonScript", () => {
  it("converts Windows drive paths into /mnt/<drive> paths", () => {
    assert.equal(toWslPath("D:\\repo\\apps\\ms-plan"), "/mnt/d/repo/apps/ms-plan");
    const cmd = buildWslPythonScript("D:\\repo\\apps\\symbiolink-ms-plan", "ms-plan", "symbiolink-plan");
    assert.equal(cmd.includes("/mnt/d/repo/apps/symbiolink-ms-plan"), true);
    assert.equal(cmd.includes("-m 'not integration' -n auto"), true);
  });
});

describe("resolvePythonExecutable", () => {
  it("picks python.exe on Windows and python3 on POSIX when available", () => {
    assert.equal(
      resolvePythonExecutable("C:\\repo\\.venv\\Scripts", "win32", (p) => p.endsWith("python.exe")),
      "C:\\repo\\.venv\\Scripts\\python.exe",
    );
    assert.equal(
      resolvePythonExecutable("/repo/.venv/bin", "linux", (p) => p.endsWith("python3")),
      "/repo/.venv/bin/python3",
    );
  });
});

describe("runInPool", () => {
  it("respects concurrency limit and collects all results in order", async () => {
    let active = 0;
    let peak = 0;
    const tasks = [{ name: "a" }, { name: "b" }, { name: "c" }, { name: "d" }];
    const results = await runInPool(tasks, 2, async (task) => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 10));
      active -= 1;
      return { name: task.name, status: "PASS", seconds: 0.01, logs: "" };
    });
    assert.equal(peak <= 2, true);
    assert.deepEqual(
      results.map((r) => r.name),
      ["a", "b", "c", "d"],
    );
  });
});
