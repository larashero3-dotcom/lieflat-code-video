import React from 'react';
import {Composition} from 'remotion';
import {FilmView} from './engine/Film';
import {resolve} from './engine/timeline';
import config from './film.config';
import {Soundtrack} from './engine/Soundtrack';

const F = resolve(config);
// the config holds components (fragments), so it is imported here, never passed as (serialised) input props
const Film: React.FC<{blur?: boolean; grain?: boolean}> = (p) => <FilmView config={config} {...p} />;

export const Root: React.FC = () => (
  <>
  <Composition id="Soundtrack" component={Soundtrack} durationInFrames={F.duration} fps={F.fps} width={F.W} height={F.H} />
  <Composition id="Film" component={Film} durationInFrames={F.duration} fps={F.fps} width={F.W} height={F.H} defaultProps={{blur: false, grain: true}} />
  </>
);
