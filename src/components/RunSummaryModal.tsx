import type { RunResult } from '../game/types';
import { Icon } from './Icons';
import { Modal } from './Modal';
import { number } from './text';

export function RunSummaryModal({ result, runNumber, onGarage, onRetry }: { result: RunResult; runNumber: number; onGarage: () => void; onRetry: () => void }) {
  return (
    <Modal titleId="summary-title" className="result-modal">
      <div className="route-kicker"><span /> ЗАЕЗД {String(runNumber).padStart(2, '0')}</div>
      <h2 id="summary-title">Итог попытки</h2>
      <div className="result-meters">{number(result.distance)} <small>м / 1 200 м</small></div>
      <div className="result-bar"><div style={{ width: result.distance / 12 + '%' }} /></div>
      <dl className="payout">
        <div><dt>За дистанцию</dt><dd>+{number(result.routeScrap)}</dd></div>
        <div><dt>За препятствия · {result.hits}</dt><dd>+{number(result.hitScrap)}</dd></div>
        <div className="payout-total"><dt><Icon name="scrap" size={18} /> Получено лома</dt><dd data-testid="reward">+{number(result.earned)}</dd></div>
      </dl>
      <footer className="result-actions">
        <button className="button secondary" onClick={onRetry}>Повторить <Icon name="restart" size={17} /></button>
        <button className="button primary" onClick={onGarage} data-initial>В гараж <Icon name="next" /></button>
      </footer>
    </Modal>
  );
}
