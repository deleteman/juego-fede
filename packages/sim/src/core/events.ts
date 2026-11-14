// Eventos con causa: la Crónica y los tests explican cada cambio a partir de aquí.

export type EventId = number;

export type SimEvent = {
  readonly id: EventId;
  readonly tick: number;
  /** Se convierte en una unión discriminada cuando lleguen los primeros sistemas. */
  readonly type: string;
  readonly actors: readonly number[];
  /** Id del evento que provocó este, o null si es espontáneo. */
  readonly cause: EventId | null;
};

export type EventInput = Pick<SimEvent, 'type' | 'actors' | 'cause'>;

export type Emit = (event: EventInput) => EventId;

/** Contador de ids del World: los ids sobreviven a guardar y cargar. */
export type EventClock = { tick: number; nextEventId: number };

/** Emisor que asigna ids crecientes y guarda en `sink` los eventos del tick en curso. */
export function createEmitter(clock: EventClock, sink: SimEvent[]): Emit {
  return (event) => {
    const id = clock.nextEventId++;
    sink.push({ id, tick: clock.tick, type: event.type, actors: event.actors, cause: event.cause });
    return id;
  };
}
