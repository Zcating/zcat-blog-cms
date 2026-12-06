import { Input } from '@zcat/ui/shadcn/ui/input';

import { useValueChannel } from '../z-form/use-value-channel';

import type React from 'react';

interface ZInputProps extends Omit<
  React.ComponentProps<'input'>,
  'onChange' | 'onInput'
> {
  className?: string;
  placeholder?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
}

export function ZInput({
  className,
  placeholder,
  value,
  defaultValue = '',
  onValueChange,
  ...rest
}: ZInputProps) {
  const {
    value: currentValue,
    setValue,
    controlProps,
    rest: forwarded,
  } = useValueChannel<string, HTMLInputElement>({
    value,
    defaultValue,
    onValueChange,
    ...rest,
  });

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setValue(event.target.value);
  };

  return (
    <Input
      className={className}
      placeholder={placeholder}
      {...(forwarded as React.ComponentProps<'input'>)}
      {...controlProps}
      value={currentValue}
      onChange={handleChange}
    />
  );
}
