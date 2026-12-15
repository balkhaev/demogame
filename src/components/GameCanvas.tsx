import { useEffect, useRef } from 'react';
import { Renderer } from '../game/renderer';
import type { GameSession } from '../game/session';

export function GameCanvas({ game }: { game: GameSession }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d', { alpha: false });
    if (!canvas || !ctx) return;
    const renderer = new Renderer(canvas, ctx);
    function size() {
      if (!canvas) return;
      const bounds = canvas.getBoundingClientRect();
      renderer.resize(bounds.width, bounds.height, window.devicePixelRatio || 1);
    }
    const observer = new ResizeObserver(size);
    observer.observe(canvas);
    size();

    let id = 0;
    let previous = 0;
    let run = game.run;
    const draw = (timestamp: number) => {
      const dt = previous ? (timestamp - previous) / 1000 : 0;
      previous = timestamp;
      if (run !== game.run) {
        run = game.run;
        renderer.reset(run);
      }
      const events = game.frame(dt);
      renderer.draw(game.run, game.phase, game.input, events, Math.min(.075, dt));
      id = requestAnimationFrame(draw);
    };
    id = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(id);
      observer.disconnect();
    };
  }, [game]);

  return <canvas ref={ref} className="game-canvas" aria-label="Трасса в закатном каньоне" />;
}
