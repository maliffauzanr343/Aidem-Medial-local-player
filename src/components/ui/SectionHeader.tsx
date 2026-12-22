import React from 'react';

interface SectionHeaderProps {
  title: string;
  meta?: string;
  action?: React.ReactNode;
}

export function SectionHeader({ title, meta, action }: SectionHeaderProps) {
  return (
    <div className="flex items-end justify-between gap-4 mb-4">
      <div className="min-w-0">
        <h2 className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          {title}
        </h2>
        {meta && (
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {meta}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
