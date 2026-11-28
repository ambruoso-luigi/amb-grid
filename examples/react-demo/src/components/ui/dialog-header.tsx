import type { ReactNode } from 'react';

export function DialogHeader({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return <div className="react-dialog__header"><span className="react-dialog__icon">{icon}</span>{children}</div>;
}
