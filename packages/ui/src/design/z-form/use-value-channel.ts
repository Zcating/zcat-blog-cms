import React from 'react';

import { usePropsValue } from '../../hooks/index';

export interface ValueChannelControlProps<E extends HTMLElement> {
  onBlur?: React.FocusEventHandler<E>;
  ref?: React.Ref<E>;
  id?: string;
  name?: string;
  [key: `aria-${string}`]: unknown;
}

export type ValueChannelProps<T, E extends HTMLElement> = {
  value?: T;
  defaultValue: T;
  onValueChange?: (value: T) => void;
  onChange?: unknown;
  onInput?: unknown;
} & ValueChannelControlProps<E>;

export function useValueChannel<T, E extends HTMLElement = HTMLElement>(
  props: ValueChannelProps<T, E> & Record<string, unknown>,
) {
  const {
    value,
    defaultValue,
    onValueChange,
    onChange: _onChange,
    onInput: _onInput,
    onBlur,
    ref,
    id,
    name,
    ...other
  } = props;

  const [currentValue, setCurrentValue] = usePropsValue<T>({
    value,
    defaultValue,
    onChange: onValueChange,
  });

  const controlProps: ValueChannelControlProps<E> = {
    onBlur,
    ref,
    id,
    name,
  };
  const rest: Record<string, unknown> = {};

  for (const [key, entry] of Object.entries(other)) {
    if (key.startsWith('aria-')) {
      (controlProps as Record<string, unknown>)[key] = entry;
    } else {
      rest[key] = entry;
    }
  }

  return {
    value: currentValue,
    setValue: setCurrentValue,
    controlProps,
    rest,
  };
}
