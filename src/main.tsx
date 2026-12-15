import { useEffect, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { GameSession } from './game/session';
import { GameCanvas } from './components/GameCanvas';
import { GarageModal } from './components/GarageModal';
import { Hud } from './components/Hud';
import { Icon } from './components/Icons';
import { RunSummaryModal } from './components/RunSummaryModal';
import { StartOverlay } from './components/StartOverlay';
import { TouchControls } from './components/TouchControls';
import { VictoryModal } from './components/VictoryModal';
import { number } from './components/text';
import './style.css';

function App() {
  const [game] = useState(() => new GameSession());
  const { phase, progress, meter, result } = useSyncExternalStore(game.subscribe, game.getSnapshot);
  const driving = phase === 'driving';
  const displayMeter = result ? { ...meter, hitScrap: 0 } : meter;

  useEffect(() => {
    window.addEventListener('keydown', game.keyDown);
    window.addEventListener('keyup', game.keyUp);
    window.addEventListener('blur', game.clearInput);
    document.addEventListener('visibilitychange', game.clearInput);
    return () => {
      window.removeEventListener('keydown', game.keyDown);
      window.removeEventListener('keyup', game.keyUp);
      window.removeEventListener('blur', game.clearInput);
      document.removeEventListener('visibilitychange', game.clearInput);
      game.dispose();
    };
  }, [game]);

  return (
    <main className="shell" data-phase={phase}>
      <header className="masthead">
        <div className="brand"><div className="brand-mark"><Icon name="bolt" size={23} /></div><div><strong>РЖАВЫЙ РУБЕЖ</strong><span>RUST RUNNER</span></div></div>
        <div className="mast-actions">
          <span className="best"><Icon name="flag" size={15} /> <span>РЕКОРД</span> <b>{number(progress.best)} м</b></span>
          <button className="icon-btn" type="button" aria-label={progress.muted ? 'Включить звук' : 'Выключить звук'} aria-pressed={progress.muted} onClick={game.toggleMute}><Icon name={progress.muted ? 'muted' : 'sound'} /></button>
          {driving && <button className="icon-btn" type="button" aria-label="Перезапустить заезд" onClick={game.start}><Icon name="restart" /></button>}
        </div>
      </header>
      <div className="console">
        <Hud progress={progress} meter={displayMeter} />
        <div className="stage">
          <GameCanvas game={game} />
          {phase === 'start' && <StartOverlay onStart={game.start} onGarage={game.openGarage} />}
          {driving && <div className="drive-tags"><span><i /> ЗАЕЗД ИДЁТ</span>{progress.levels.nitro > 0 && <span className="nitro-tag"><Icon name="bolt" size={13} /> {Math.ceil(meter.nitro * 100)}%</span>}</div>}
          {driving && <TouchControls boost={progress.levels.nitro > 0} charge={meter.nitro} onDown={game.pointerDown} onUp={game.pointerUp} />}
        </div>
        <footer className="control-strip" aria-label="Клавиши управления">
          <div className="controls-list">
            <span><kbd>D</kbd><kbd>→</kbd> Газ</span>
            <span><kbd>A</kbd><kbd>←</kbd> Тормоз</span>
            <span><kbd>Q</kbd><kbd>E</kbd> Наклон</span>
            <span><kbd>Shift</kbd> Нитро</span>
            <span><kbd>R</kbd> Рестарт</span>
          </div>
          <span className="route-label"><Icon name="flag" size={15} /> ЗАСТАВА-7</span>
        </footer>
      </div>
      {phase === 'summary' && result && <RunSummaryModal result={result} runNumber={progress.runs} onGarage={game.openGarage} onRetry={game.start} />}
      {phase === 'garage' && <GarageModal progress={progress} onBuy={game.buy} onClose={game.closeGarage} onDrive={game.start} onReset={game.reset} />}
      {phase === 'victory' && result && <VictoryModal result={result} onReplay={game.start} onReset={game.reset} />}
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
