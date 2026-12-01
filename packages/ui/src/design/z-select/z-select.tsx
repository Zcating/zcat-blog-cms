import * as Shadcn from '@zcat/ui/shadcn/ui/select';

import { useValueChannel } from '../z-form/use-value-channel';

import type React from 'react';

interface ZSelectProps<T extends string = string> {
  size?: 'md' | 'sm' | 'lg';
  className?: string;
  placeholder?: string;
  options: CommonOption<T>[];
  value?: T;
  defaultValue?: T;
  onValueChange?: (value: T) => void;
  onBlur?: React.FocusEventHandler<HTMLButtonElement>;
  ref?: React.Ref<HTMLButtonElement>;
  id?: string;
  name?: string;
  [key: `aria-${string}`]: unknown;
}

export function ZSelect<T extends string = string>({
  size,
  className,
  placeholder,
  options,
  value,
  defaultValue,
  onValueChange,
  ...rest
}: ZSelectProps<T>) {
  const {
    value: currentValue,
    setValue,
    controlProps,
    rest: forwarded,
  } = useValueChannel<T | undefined, HTMLButtonElement>({
    value,
    defaultValue,
    onValueChange: (nextValue) => {
      if (nextValue !== undefined) {
        onValueChange?.(nextValue);
      }
    },
    ...rest,
  });

  const { name, ...triggerProps } = controlProps;

  const handleChange = (nextValue: string) => {
    if (nextValue === '') {
      return;
    }
    setValue(nextValue as T);
  };

  return (
    <Shadcn.Select
      {...(forwarded as React.ComponentProps<typeof Shadcn.Select>)}
      name={name}
      value={currentValue ?? ''}
      onValueChange={handleChange}
    >
      <Shadcn.SelectTrigger size={size} className={className} {...triggerProps}>
        <Shadcn.SelectValue placeholder={placeholder} />
      </Shadcn.SelectTrigger>
      <Shadcn.SelectContent>
        <Shadcn.SelectGroup>
          {options.map((option, index) => (
            <Shadcn.SelectItem key={index.toString()} value={option.value}>
              {option.label}
            </Shadcn.SelectItem>
          ))}
        </Shadcn.SelectGroup>
      </Shadcn.SelectContent>
    </Shadcn.Select>
  );
}
