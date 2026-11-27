/**
 * Every fill the config can name with {move: '<id>'}: the selected public moves + fillers.
 * GENERATED for moves; add a filler by importing its module and adding one line to FILLERS.
 */
import type {FillModule, Role} from './types';
import * as m_carried_key_window_swap from '../moves/carried-key-window-swap';
import * as m_checklist_narration from '../moves/checklist-narration';
import * as m_icon_replaces_letter from '../moves/icon-replaces-letter';
import {FILLERS} from './fillers';

/** Roles each move suits (moves predate the skeleton, so their roles live here). */
export const MOVES: Record<string, FillModule> = {
  'carried-key-window-swap': {C: m_carried_key_window_swap.CarriedKeyWindowSwap, dur: m_carried_key_window_swap.dur, roles: ["handoff"]},
  'checklist-narration': {C: m_checklist_narration.ChecklistNarration, dur: m_checklist_narration.dur, roles: ["work"]},
  'icon-replaces-letter': {C: m_icon_replaces_letter.IconReplacesLetter, dur: m_icon_replaces_letter.dur, roles: ["hook", "proof"]},
};

export const REGISTRY: Record<string, FillModule> = {...MOVES, ...FILLERS};

export const fillOf = (id: string): FillModule => {
  const m = REGISTRY[id];
  if (!m) throw new Error(`unknown move/filler "${id}". Known: ${Object.keys(REGISTRY).join(', ')}`);
  return m;
};
export const idsFor = (role: Role) => Object.entries(REGISTRY).filter(([, m]) => m.roles.includes(role)).map(([k]) => k);
