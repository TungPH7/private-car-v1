import { expect, test, vi } from 'vitest';

// The CSP of production allows no eval (`script-src 'self' 'unsafe-inline'`), and Firefox logs every `new Function` it
// blocks as an error of the console, even one whose throw the page catches (AC7 of PCAR-8, QA of PCAR-23). Zod probes
// `new Function("")` when it builds an object schema, unless it runs jitless. The client entry turns that on before the
// code of the app builds any schema.
test('the client entry makes Zod build and parse object schemas without the Function constructor', async () => {
  const calls: unknown[][] = [];
  const NativeFunction = globalThis.Function;
  vi.stubGlobal(
    'Function',
    new Proxy(NativeFunction, {
      construct(target, args: unknown[]) {
        calls.push(args);
        return Reflect.construct(target, args) as object;
      },
      apply(target, thisArg, args: unknown[]) {
        calls.push(args);
        return Reflect.apply(target, thisArg, args) as unknown;
      },
    }),
  );

  await import('~/instrumentation-client');
  const z = await import('zod');
  const schema = z.object({ brandName: z.string(), channels: z.object({ phone: z.string() }) });

  expect(
    schema.parse({ brandName: 'Lantern Drivers', channels: { phone: '84900000000' } }),
  ).toEqual({ brandName: 'Lantern Drivers', channels: { phone: '84900000000' } });
  expect(calls).toEqual([]);
});
