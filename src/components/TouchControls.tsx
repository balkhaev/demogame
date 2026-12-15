import { useState } from 'react';
import type { PointerEvent } from 'react';
import type { Controls } from '../game/types';
import { Icon } from './Icons';

const touchHint: Partial<Record<keyof Controls, string>> = {
  brake: 'Замедляет на земле и поднимает нос в прыжке',
  tiltForward: 'Опускает нос в прыжке',
  throttle: 'Разгоняет багги на земле',
};

export function TouchControls({ boost, charge, onDown, onUp }: {
  boost: boolean;
  charge: number;
  onDown: (action: keyof Controls, pointer: number) => void;
  onUp: (pointer: number) => void;
}) {
  const [held, setHeld] = useState<Record<number, keyof Controls>>({});

  function press(action: keyof Controls, event: PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setHeld(previous => ({ ...previous, [event.pointerId]: action }));
    onDown(action, event.pointerId);
  }
  function release(event: PointerEvent<HTMLButtonElement>) {
    onUp(event.pointerId);
    setHeld(previous => {
      const next = { ...previous };
      delete next[event.pointerId];
      return next;
    });
  }

  function button(action: keyof Controls, text: string, icon: 'left' | 'right' | 'up' | 'bolt', disabled = false) {
    return <button type="button" className={'touch-btn touch-' + action}
      aria-label={text} aria-description={touchHint[action]} aria-pressed={Object.values(held).includes(action)} aria-disabled={disabled}
      onPointerDown={event => { if (!disabled) press(action, event); }}
      onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release} onContextMenu={event => event.preventDefault()}>
      <Icon name={icon} size={22} />
      <span>{text}</span>
      {action === 'boost' && boost && <i style={{ width: 100 * charge + '%' }} />}
    </button>;
  }

  return (
    <div className="touch-controls" aria-label="Сенсорное управление">
      <div>{button('brake', 'Тормоз', 'left')}{button('tiltForward', 'Наклон', 'right')}</div>
      <div>{button('boost', 'Boost', 'bolt', !boost || charge <= 0)}{button('throttle', 'Газ', 'up')}</div>
    </div>
  );
}
