import { Icon } from './Icons';

export function StartOverlay({ onStart, onGarage }: { onStart: () => void; onGarage: () => void }) {
  return (
    <section className="start-overlay" aria-labelledby="game-title">
      <div className="start-shade" />
      <div className="start-content">
        <div className="route-kicker"><span /> КАНЬОН · МАРШРУТ 07</div>
        <h1 id="game-title">Ржавый<br /><em>Рубеж</em></h1>
        <p>Пробейся через завалы, собери лом и доберись до Заставы‑7.</p>
        <div className="start-actions">
          <button type="button" className="button primary" onClick={onStart}>Начать заезд <Icon name="next" /></button>
          <button type="button" className="button secondary" onClick={onGarage}><Icon name="wrench" size={17} /> Гараж</button>
        </div>
      </div>
      <div className="scene-caption"><Icon name="flag" size={17} /><span>ЗАСТАВА-7</span><strong>1 200 М</strong></div>
    </section>
  );
}
