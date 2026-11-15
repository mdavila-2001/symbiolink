import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildTargets, endpointOf } from "./health-targets.mjs";

describe("endpointOf", () => {
  it("uses the explicit port", () => {
    assert.deepEqual(endpointOf("redis://default:pw@cache.test:6380/0"), { host: "cache.test", port: 6380 });
  });

  it("falls back to the default port of the scheme", () => {
    assert.equal(endpointOf("rediss://cache.test/0").port, 6379);
    assert.equal(endpointOf("amqp://rabbitmq/%2Fsymbiolink").port, 5672);
    assert.equal(endpointOf("https://s3.test").port, 443);
    assert.equal(endpointOf("postgresql://u:p@db.test/app").port, 5432);
  });

  it("marks mongodb+srv so DNS SRV can be resolved", () => {
    assert.deepEqual(endpointOf("mongodb+srv://u:p@cluster.test/db"), { host: "cluster.test", srv: true });
  });

  it("never exposes credentials", () => {
    assert.equal(JSON.stringify(endpointOf("redis://default:secret@cache.test:6379")).includes("secret"), false);
  });
});

describe("buildTargets", () => {
  const env = {
    REDIS_URL: "redis://c.test:6379",
    AMQP_URL: "amqp://r.test:5672",
    AWS_ENDPOINT_URL_S3: "https://s3.test",
    MONGODB_URI: "mongodb+srv://u:p@m.test/db",
    IDENTITY_DATABASE_URL: "postgresql://u:p@i.test/db",
    PAYMENTS_DATABASE_URL: "postgresql://u:p@pay.test/db",
  };

  it("lists redis, rabbitmq, s3, mongodb and every configured postgres", () => {
    assert.deepEqual(
      buildTargets(env).map((target) => target.name),
      ["redis", "rabbitmq", "s3", "mongodb", "postgres:identity", "postgres:payments"],
    );
  });

  it("skips variables that are not defined instead of failing", () => {
    assert.deepEqual(buildTargets({ REDIS_URL: "redis://c.test" }).map((target) => target.name), ["redis"]);
  });
});
