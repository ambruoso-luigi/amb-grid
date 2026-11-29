import { useRef, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Braces, X } from 'lucide-react';
import { DialogHeader } from './dialog-header';

type SheetProps = {
  children: ReactNode;
  description: string;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  title: string;
  closeLabel: string;
  onContentChange?: (element: HTMLDivElement | null) => void;
  onCloseComplete?: () => void;
};

export function Sheet({ children, description, onOpenChange, open, title, closeLabel, onContentChange, onCloseComplete }: SheetProps) {
  const previousFocus = useRef<HTMLElement | null>(null);
  return (
    <Dialog.Root onOpenChange={onOpenChange} open={open}>
      <Dialog.Portal>
        <Dialog.Overlay className="react-sheet__overlay" />
        <Dialog.Content ref={onContentChange} className="react-sheet__content" onOpenAutoFocus={() => { previousFocus.current = document.activeElement as HTMLElement; }} onCloseAutoFocus={event => { if (previousFocus.current?.isConnected) { event.preventDefault(); previousFocus.current.focus(); } onCloseComplete?.(); }}>
          <DialogHeader icon={<Braces aria-hidden="true" size={20} strokeWidth={1.75} />}><Dialog.Title>{title}</Dialog.Title></DialogHeader>
          <Dialog.Description>{description}</Dialog.Description>
          {children}
          <div className="react-dialog__actions"><Dialog.Close aria-label={closeLabel} className="react-dialog__button--primary"><X aria-hidden="true" size={16} strokeWidth={2} />{closeLabel}</Dialog.Close></div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
