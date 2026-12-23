import { useState, type ReactNode } from 'react';
import { ChevronIcon } from './ChevronIcon';

interface Props {
  title: string;
  summary?: string;
  defaultOpen?: boolean;
  children: ReactNode;
  id?: string | undefined;
  'data-tour'?: string;
}

export function CollapsibleSection({ title, summary, defaultOpen = true, children, id, 'data-tour': dataTour }: Props) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div id={id} className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-2xl overflow-hidden shadow-sm shadow-gray-900/5" data-tour={dataTour}>
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-expanded={isOpen}
        className="group w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors duration-200 text-left"
      >
        <div>
          <h2 className="text-base font-bold text-gray-800 dark:text-gray-100">
            {title}
          </h2>
          {isOpen && summary && (
            <span className="text-xs text-gray-600 dark:text-gray-400 font-normal normal-case tracking-normal">
              {summary}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {!isOpen && summary && (
            <span className="text-sm text-gray-600 dark:text-gray-400 truncate max-w-[200px]">
              {summary}
            </span>
          )}
          <ChevronIcon open={isOpen} className="text-gray-600 dark:text-gray-400 group-hover:text-gray-800 dark:group-hover:text-gray-200" />
        </div>
      </button>
      {isOpen && (
        <div className="px-4 pb-4 animate-fade-in">
          {children}
        </div>
      )}
    </div>
  );
}
