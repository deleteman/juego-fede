import { describe, expect, it } from 'vitest';
import { createOrientation, type OrientationPort } from './orientation';

function fakePort(fail = false): OrientationPort & { calls: string[] } {
  const calls: string[] = [];
  const result = (): Promise<void> => (fail ? Promise.reject(new Error('no soportado')) : Promise.resolve());
  return {
    calls,
    lock: (o) => {
      calls.push(`lock ${o}`);
      return result();
    },
    unlock: () => {
      calls.push('unlock');
      return result();
    },
  };
}

describe('orientation', () => {
  it('bloquea y desbloquea cuando cambia la orientación pedida', () => {
    const port = fakePort();
    const o = createOrientation(port);
    o.set('landscape');
    o.set('portrait');
    o.set('any');
    expect(port.calls).toEqual(['lock landscape', 'lock portrait', 'unlock']);
  });

  it('no repite la llamada cuando se pide la misma orientación', () => {
    const port = fakePort();
    const o = createOrientation(port);
    o.set('landscape');
    o.set('landscape');
    expect(port.calls).toEqual(['lock landscape']);
  });

  it('reintenta en la siguiente petición cuando el plugin falla', async () => {
    const port = fakePort(true);
    const o = createOrientation(port);
    o.set('landscape');
    await Promise.resolve();
    await Promise.resolve();
    o.set('landscape');
    expect(port.calls).toEqual(['lock landscape', 'lock landscape']);
  });

  it('no hace nada cuando no hay plataforma nativa', () => {
    expect(() => createOrientation(null).set('landscape')).not.toThrow();
  });
});
