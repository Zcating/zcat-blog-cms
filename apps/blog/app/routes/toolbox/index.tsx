import { createFileRoute } from '@tanstack/react-router';

import { ToolboxHomePage } from '@blog/features/toolbox/pages/toolbox-home';

export const Route = createFileRoute('/toolbox/')({
  head: () => ({
    meta: [
      { title: '工具箱' },
      {
        name: 'description',
        content: '常用功能入口',
      },
    ],
  }),
  component: ToolboxHomePage,
});
