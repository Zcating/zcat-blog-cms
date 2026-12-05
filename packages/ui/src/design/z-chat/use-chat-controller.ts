import { useConstant } from '../../hooks/index';

import { Message, MessageImpl } from './use-chat-message';

export class ZChatController {
  private _messages: MessageImpl[];
  private _listeners: Set<(messages: MessageImpl[]) => void>;

  constructor(initialMessages: Message[] = []) {
    this._messages = initialMessages.map(MessageImpl.from);
    this._listeners = new Set<(messages: MessageImpl[]) => void>();
  }

  private _notify() {
    const copy = [...this._messages];
    this._listeners.forEach((fn) => fn(copy));
  }

  get messages() {
    return this._messages;
  }

  get lastMessage(): MessageImpl | undefined {
    return this._messages[this._messages.length - 1];
  }

  json() {
    return this._messages.map((msg) => msg.json);
  }

  subscribe(listener: (messages: MessageImpl[]) => void) {
    this._listeners.add(listener);
    return () => {
      this._listeners.delete(listener);
    };
  }

  set(messages: (Message | MessageImpl)[]) {
    this._messages = messages.map(MessageImpl.from);
    this._notify();
  }

  add(message: Message | MessageImpl): MessageImpl {
    const msg = MessageImpl.from(message);
    this._messages.push(msg);
    this._notify();
    return msg;
  }

  pop() {
    const msg = this._messages.pop();
    if (msg) {
      this._notify();
    }
    return msg;
  }

  clear() {
    this._messages = [];
    this._notify();
  }
}

export function useZChatController(initialMessages: Message[] = []) {
  return useConstant(() => new ZChatController(initialMessages));
}
