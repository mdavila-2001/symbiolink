import { readFileSync } from 'node:fs';

const FORBIDDEN_BROKER_PACKAGES = /amqp|rabbit/i;

describe('gateway dependencies', () => {
  it('has zero RabbitMQ or AMQP dependencies', () => {
    const manifest = JSON.parse(readFileSync('package.json', 'utf8')) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    const names = [
      ...Object.keys(manifest.dependencies ?? {}),
      ...Object.keys(manifest.devDependencies ?? {}),
    ];

    expect(
      names.filter((name) => FORBIDDEN_BROKER_PACKAGES.test(name)),
    ).toEqual([]);
  });
});
