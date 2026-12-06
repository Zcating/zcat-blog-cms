import { createFileRoute } from '@tanstack/react-router';

import { ToolboxLayoutRoute } from '@blog/features/toolbox/pages/toolbox-layout';

export const Route = createFileRoute('/toolbox')({
  component: ToolboxLayoutRoute,
});
