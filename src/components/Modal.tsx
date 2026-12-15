import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';

export function Modal({ titleId, className = '', onClose, children }: { titleId: string; className?: string; onClose?: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    dialog?.querySelector<HTMLElement>('[data-initial]')?.focus({ preventScroll: true });
    return () => { dialog?.close(); };
  }, []);

  return <dialog ref={ref} className={'modal ' + className} aria-labelledby={titleId} onCancel={event => {
    event.preventDefault();
    onClose?.();
  }}>{children}</dialog>;
}
