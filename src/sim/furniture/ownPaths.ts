// Os lugares a que só se chega por um caminho próprio, que contorna um móvel: as cadeiras, e o que fica atrás da maca do ambiente
// clínico. A simulação anda por estes pontos (world/tableRoutine.ts), em vez de seguir em linha reta.

import type { Activity } from '../types.ts';
import { CLINIC_PATHS, CLINIC_SHORTCUTS } from './clinic.ts';
import { type FloorPoint, SERVED_PATHS, STOOL_PATHS, type StoolKind } from './kitchen.ts';
import { DESK_PATH, PILLS_TO_DESK } from './storage.ts';

/** As cadeiras, e os lugares do ambiente clínico em que se fica em pé. */
export type SeatKind = StoolKind | keyof typeof CLINIC_PATHS;
/** Do corredor a cada um. É também por onde se sai. */
export const SEAT_PATHS: Record<SeatKind, FloorPoint[]> = { ...STOOL_PATHS, ...CLINIC_PATHS, desk: DESK_PATH };

/** Por onde se chega a cada um direto do lugar anterior: do buffet, dos porta-comprimidos ou da etapa anterior da pesquisa. */
const ARRIVAL_PATHS: Partial<Record<Activity, Partial<Record<SeatKind, FloorPoint[]>>>> = {
  cook: SERVED_PATHS, storage: { desk: PILLS_TO_DESK }, clinic: CLINIC_SHORTCUTS,
};
/** O atalho até este lugar, na sala deste tipo. undefined: não há, e se vai pelo corredor. */
export const arrivalPath = (activity: Activity, seat: SeatKind): FloorPoint[] | undefined => ARRIVAL_PATHS[activity]?.[seat];
