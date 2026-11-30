import { Checkbox } from '@zcat/ui/shadcn/ui/checkbox';

import { useValueChannel } from '../z-form/use-value-channel';

import type React from 'react';

export interface ZCheckboxProps extends Omit<
  React.ComponentProps<typeof Checkbox>,
  | 'checked'
  | 'onCheckedChange'
  | 'onChange'
  | 'onInput'
  | 'value'
  | 'defaultValue'
> {
  value?: boolean;
  defaultValue?: boolean;
  onValueChange?: (checked: boolean) => void;
}

export function ZCheckbox({
  value,
  defaultValue = false,
  onValueChange,
  ...props
}: ZCheckboxProps) {
  const {
    value: currentValue,
    setValue,
    controlProps,
    rest: forwarded,
  } = useValueChannel<boolean, HTMLButtonElement>({
    value,
    defaultValue,
    onValueChange,
    ...props,
  });

  return (
    <Checkbox
      {...(forwarded as React.ComponentProps<typeof Checkbox>)}
      {...controlProps}
      checked={currentValue}
      onCheckedChange={(checked) => setValue(checked === true)}
    />
  );
}
