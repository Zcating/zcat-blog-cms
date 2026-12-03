import React from 'react';

import { useMount } from '../../hooks/index';

import { ZChatController } from './use-chat-controller';
import { MessageImpl } from './use-chat-message';

export function useChatMessages(controller: ZChatController) {
  const [values, setValues] = React.useState<MessageImpl[]>([]);

  useMount(() => {
    return controller.subscribe((messages) => {
      setValues(messages);
    });
  });

  return values;
}
