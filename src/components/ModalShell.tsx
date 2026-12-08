import React from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useBodyScrollLock, useEscapeKey } from '../hooks/useBodyScrollLock';

interface ModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  /** Content of the pinned header row (left of the close button). */
  header?: React.ReactNode;
  /** Accessible dialog label. */
  label: string;
  children: React.ReactNode;
  /** Optional pinned footer. */
  footer?: React.ReactNode;
  /** Tailwind max-width for the panel, e.g. 'max-w-md'. */
  maxWidth?: string;
  /** Vertical placement of the panel. */
  align?: 'center' | 'top';
  /** Extra classes for the panel. */
  panelClassName?: string;
  /** Extra classes for the pinned header row. */
  headerClassName?: string;
  /** Extra classes for the scrollable body. */
  bodyClassName?: string;
  /** Ref to the scrollable body (e.g. to reset scroll position). */
  bodyRef?: React.Ref<HTMLDivElement>;
}

/**
 * Shared modal frame: portalled to <body> above the sticky header and the bottom
 * audio player (z-110), capped at 90dvh so mobile browser bars never clip it,
 * with a pinned header + close button and only the body scrolling.
 */
export const ModalShell: React.FC<ModalShellProps> = ({
  isOpen,
  onClose,
  header,
  label,
  children,
  footer,
  maxWidth = 'max-w-lg',
  align = 'center',
  panelClassName = '',
  headerClassName = '',
  bodyClassName = '',
  bodyRef,
}) => {
  useBodyScrollLock(isOpen);
  useEscapeKey(isOpen, onClose);

  if (!isOpen) return null;

  return createPortal(
    <div
      className={`fixed inset-0 z-[110] bg-black/75 backdrop-blur-xs flex justify-center ${
        align === 'top' ? 'items-start pt-[5dvh]' : 'items-center'
      }`}
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onMouseDown={(e) => e.stopPropagation()}
        className={`relative bg-white rounded-2xl shadow-2xl border border-gray-100 w-[calc(100%-1.5rem)] ${maxWidth} max-h-[90dvh] flex flex-col overflow-hidden ${panelClassName}`}
      >
        <div className={`shrink-0 flex items-center justify-between gap-2 pl-4 sm:pl-6 pr-1.5 sm:pr-3 py-1 border-b border-gray-100 bg-white ${headerClassName}`}>
          <div className="min-w-0 flex-1">{header}</div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="shrink-0 min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full text-gray-700 hover:text-black hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            <X className="w-6 h-6" strokeWidth={2.5} />
          </button>
        </div>

        <div ref={bodyRef} className={`flex-1 min-h-0 overflow-y-auto overscroll-contain ${bodyClassName}`}>{children}</div>

        {footer && <div className="shrink-0 border-t border-gray-100 bg-white">{footer}</div>}
      </div>
    </div>,
    document.body
  );
};
