import { ZView } from '@zcat/ui';

import type { ReactNode } from 'react';

export interface PaginatedListEmptyProps {
  icon: ReactNode;
  title: string;
  description: string;
}

export function PaginatedListEmpty({
  icon,
  title,
  description,
}: PaginatedListEmptyProps) {
  return (
    <ZView className="flex flex-col items-center gap-3 py-16 text-center">
      <ZView className="text-muted-foreground">{icon}</ZView>
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="max-w-md text-sm text-muted-foreground">{description}</p>
    </ZView>
  );
}
