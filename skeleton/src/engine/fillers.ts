/**
 * Fillers extracted from the five example films (../fillers/*.tsx). One line per filler; the registry merges these
 * with the selected public moves. A filler module exports: default component, dur, roles, needs?, anchors?, events?, cursors?, opaque?
 */
import type {FillModule} from './types';
import * as f_input_bar_ask from '../fillers/input-bar-ask';
import * as f_end_lockup from '../fillers/end-lockup';
import * as f_point_line_open from '../fillers/point-line-open';
import * as f_curved_card_orbit from '../fillers/curved-card-orbit';
import * as f_colourway_flip from '../fillers/colourway-flip';
import * as f_deck_fly_in from '../fillers/deck-fly-in';

const F = (m: any): FillModule => ({C: m.default, dur: m.dur, durOf: m.durOf, roles: m.roles, anchors: m.anchors, events: m.events, cursors: m.cursors, opaque: m.opaque, needs: m.needs});

export const FILLERS: Record<string, FillModule> = {
  'input-bar-ask': F(f_input_bar_ask),
  'end-lockup': F(f_end_lockup),
  'point-line-open': F(f_point_line_open),
  'curved-card-orbit': F(f_curved_card_orbit),
  'colourway-flip': F(f_colourway_flip),
  'deck-fly-in': F(f_deck_fly_in),
};
