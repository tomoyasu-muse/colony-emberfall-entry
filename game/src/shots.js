// The screenshot scenes behind ?shot=start|play|build|end. Each one stages a real
// settlement with the world's own rules (demo builds it, then it runs forward a
// little), so the frame is what a short game really looks like and the same seed
// always gives the same frame.
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

export function stageShot(name, world) {
  if (name === 'play') {
    world.demo('play');
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'build') {
    world.demo('build');
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    world.demo('end');
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  world.demo('start');
  return { screen: SCREEN_TITLE, best: 0 };
}
