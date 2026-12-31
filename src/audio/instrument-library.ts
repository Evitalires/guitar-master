import {
  type BridgeBank,
  loadArticulations,
  loadBridge,
  loadSampleBank,
} from "./clean-guitar";

export const INSTRUMENTS = [
  { id: "electric", label: "Electric · Clean" },
  { id: "steel", label: "Acoustic · Steel-string" },
  { id: "nylon", label: "Classical · Nylon-string" },
] as const;
export type InstrumentId = (typeof INSTRUMENTS)[number]["id"];

export function instrumentId(value: string | null): InstrumentId {
  return value === "steel" || value === "nylon" ? value : "electric";
}

export const STEEL_ROOTS = [
  40, 43, 46, 49, 52, 55, 58, 61, 64, 68, 71, 74, 77, 80, 83,
] as const;
export const NYLON_ROOTS = [
  40, 43, 45, 48, 50, 52, 55, 57, 59, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84,
] as const;

export interface GuitarInstrument {
  id: InstrumentId;
  bank: BridgeBank;
}

export { nearestSampleRoot } from "./clean-guitar";

async function loadInstrument(
  context: BaseAudioContext,
  id: InstrumentId,
): Promise<GuitarInstrument> {
  if (id === "electric") {
    const bank = await loadBridge(context);
    await loadArticulations(context, bank, id);
    return { id, bank };
  }
  const roots = id === "steel" ? STEEL_ROOTS : NYLON_ROOTS;
  const bank = await loadSampleBank(
    context,
    roots.map((key) => [
      key,
      id === "steel"
        ? new URL(`./samples/steel/${key}.wav`, import.meta.url)
        : new URL(`./samples/nylon/${key}.flac`, import.meta.url),
    ]),
  );
  // Never present a silent or oscillator-only bank as a recorded acoustic.
  if (bank.size !== roots.length)
    throw new Error("Incomplete guitar sample bank");
  await loadArticulations(context, bank, id);
  return { id, bank };
}

/** Deduplicate concurrent loads and cache decoded banks per audio context. */
export class InstrumentLibrary {
  private readonly contexts = new WeakMap<
    BaseAudioContext,
    Map<InstrumentId, Promise<GuitarInstrument>>
  >();

  constructor(private readonly loader = loadInstrument) {}

  load(context: BaseAudioContext, id: InstrumentId): Promise<GuitarInstrument> {
    let cache = this.contexts.get(context);
    if (!cache) {
      cache = new Map();
      this.contexts.set(context, cache);
    }
    const found = cache.get(id);
    if (found) return found;
    const banks = cache;
    const pending = this.loader(context, id).catch((error: unknown) => {
      banks.delete(id);
      throw error;
    });
    banks.set(id, pending);
    return pending;
  }
}
