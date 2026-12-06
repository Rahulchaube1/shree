'use client';

import { ArrowLeft } from 'lucide-react';
import { useLayoutEffect, useRef, type ComponentPropsWithoutRef } from 'react';

type ToolDialogProps = ComponentPropsWithoutRef<'dialog'> & {
  onDismiss: () => void;
};

export function SearchToolDialog({
  onDismiss,
  children,
  ...props
}: ToolDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      {...props}
      ref={ref}
      onCancel={(event) => {
        event.preventDefault();
        onDismiss();
      }}
    >
      {children}
    </dialog>
  );
}

export function SearchToolBack({
  welcome,
  onClick,
}: {
  welcome: boolean;
  onClick: () => void;
}) {
  const destination = welcome ? 'search' : 'chat';
  return (
    <button
      type="button"
      className="q-tool-back"
      onClick={onClick}
      aria-label={`Back to ${destination}`}
    >
      <ArrowLeft size={18} aria-hidden="true" />
      <span>
        Back<span className="q-back-destination"> to {destination}</span>
      </span>
    </button>
  );
}
