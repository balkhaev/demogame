import { useState } from 'react';
import { UPGRADES } from '../game/config';
import type { Progress, UpgradeKey } from '../game/types';
import { Icon } from './Icons';
import { Modal } from './Modal';
import { number } from './text';

const symbols = { tank: 'fuel', engine: 'engine', bumper: 'bumper', nitro: 'nitro' } as const;

export function GarageModal({ progress, onBuy, onClose, onDrive, onReset }: {
  progress: Progress;
  onBuy: (key: UpgradeKey) => void;
  onClose: () => void;
  onDrive: () => void;
  onReset: () => void;
}) {
  const [reset, showReset] = useState(false);
  return (
    <Modal titleId="garage-title" className="garage-modal" onClose={onClose}>
      <header className="modal-head">
        <div>
          <div className="route-kicker"><span /> РЕМОНТНЫЙ БОКС</div>
          <h2 id="garage-title">Гараж</h2>
        </div>
        <div className="garage-tools">
          <div className="wallet" aria-label="Доступный лом"><Icon name="scrap" /><strong>{number(progress.scrap)}</strong> лома</div>
          <button className="icon-btn" onClick={onClose} aria-label="Закрыть гараж" data-initial><Icon name="close" /></button>
        </div>
      </header>

      <div className="upgrades">
        {UPGRADES.map(upgrade => {
          const level = progress.levels[upgrade.key];
          const maxed = level >= upgrade.costs.length;
          const price: number = upgrade.costs[level];
          const next = upgrade.values[level + 1];
          const current = upgrade.values[level];
          return (
            <article key={upgrade.key} className={'upgrade-card upgrade-' + upgrade.key}>
              <div className="upgrade-top">
                <div className="upgrade-icon"><Icon name={symbols[upgrade.key]} size={28} /></div>
                <span className="level" aria-label={'Уровень ' + level + ' из ' + upgrade.costs.length}>
                  УР. {level}/{upgrade.costs.length}
                  <span>{upgrade.costs.map((_, index) => <i key={index} className={index < level ? 'filled' : ''} />)}</span>
                </span>
              </div>
              <h3>{upgrade.name}</h3>
              <p>{upgrade.detail}</p>
              <div className="upgrade-bottom">
                <span className="upgrade-delta">{current}{maxed ? '' : ' → ' + String(next).replace('.', ',')}{upgrade.unit}</span>
                <button className="buy-btn" type="button" onClick={() => onBuy(upgrade.key)} disabled={maxed || price > progress.scrap}
                  aria-label={maxed ? upgrade.name + ' · максимальный уровень' : 'Купить: ' + upgrade.name + ' за ' + price + ' лома'}>
                  {maxed ? 'Макс.' : <><Icon name="scrap" size={15} /> {price}</>}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <footer className="modal-footer">
        {reset
          ? <div className="reset-confirm"><span>Удалить заезды и покупки?</span><button className="text-btn danger" onClick={onReset}>Да, сбросить</button><button className="text-btn" onClick={() => showReset(false)}>Отмена</button></div>
          : <button className="text-btn" onClick={() => showReset(true)}>Сбросить прогресс</button>}
        <button className="button primary" onClick={onDrive}>На трассу <Icon name="next" /></button>
      </footer>
    </Modal>
  );
}
