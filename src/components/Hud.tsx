import { FINISH } from '../game/config';
import type { Progress, Readout } from '../game/types';
import { Icon } from './Icons';
import { number } from './text';

export function Hud({ progress, meter }: { progress: Progress; meter: Readout }) {
  const percent = Math.ceil(meter.fuel * 100);
  return (
    <section className="hud" aria-label="Приборная панель">
      <div className={'hud-cell fuel' + (meter.lowFuel ? ' low' : '')}>
        <div className="hud-label"><Icon name="fuel" size={16} /><span>{meter.lowFuel ? 'Мало топлива' : 'Топливо'}</span><strong data-testid="fuel">{percent}%</strong></div>
        <div className="fuel-bar" role="meter" aria-label="Топливо" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}
          aria-valuetext={percent + '%' + (meter.lowFuel ? ', мало топлива' : '')}>
          <div style={{ width: percent + '%' }} />
        </div>
      </div>
      <div className="hud-cell route">
        <div className="hud-label"><span>Маршрут</span><strong data-testid="distance">{number(meter.distance)} <small>/ 1 200 м</small></strong></div>
        <div className="route-bar" role="progressbar" aria-label="Пройденная дистанция" aria-valuenow={meter.distance} aria-valuemin={0} aria-valuemax={FINISH}>
          <div style={{ width: 100 * meter.distance / FINISH + '%' }} />
          {[1, 2, 3, 4, 5].map(tick => <i key={tick} style={{ left: 100 * tick / 6 + '%' }} />)}
        </div>
      </div>
      <div className="hud-cell reading speed">
        <div className="hud-label">Скорость</div>
        <strong data-testid="speed">{meter.speed} <small>км/ч</small></strong>
      </div>
      <div className="hud-cell reading stash">
        <div className="hud-label"><Icon name="scrap" size={15} /> Лом</div>
        <strong data-testid="scrap">{number(progress.scrap + meter.hitScrap)}</strong>
      </div>
      <div className="hud-cell reading run-no">
        <div className="hud-label">Заезд</div>
        <strong>{String(Math.max(1, progress.runs)).padStart(2, '0')}</strong>
      </div>
    </section>
  );
}
