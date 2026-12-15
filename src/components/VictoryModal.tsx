import { useState } from 'react';
import type { RunResult } from '../game/types';
import { Icon } from './Icons';
import { Modal } from './Modal';
import { number } from './text';

export function VictoryModal({ result, onReplay, onReset }: { result: RunResult; onReplay: () => void; onReset: () => void }) {
  const [reset, showReset] = useState(false);
  const seconds = Math.floor(result.time);
  const time = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  return (
    <Modal titleId="victory-title" className="result-modal victory-modal">
      <div className="victory-flag"><Icon name="flag" size={42} /></div>
      <div className="route-kicker"><span /> МАРШРУТ ПРОЙДЕН</div>
      <h2 id="victory-title">Победа!</h2>
      <p>Ты добрался до Заставы‑7.</p>
      <dl className="victory-stats">
        <div><dt>Дистанция</dt><dd>{number(result.distance)} <small>м</small></dd></div>
        <div><dt>Время</dt><dd>{time}</dd></div>
        <div><dt>Лом за выезд</dt><dd>+{number(result.earned)}</dd></div>
      </dl>
      <button className="button primary" onClick={onReplay} data-initial>Сыграть ещё <Icon name="next" /></button>
      {reset
        ? <div className="reset-confirm"><span>Удалить заезды и покупки?</span><button className="text-btn danger" onClick={onReset}>Да, сбросить</button><button className="text-btn" onClick={() => showReset(false)}>Отмена</button></div>
        : <button className="text-btn" onClick={() => showReset(true)}>Сбросить прогресс</button>}
    </Modal>
  );
}
