import * as React from 'react';

import { cn, Textarea } from '../../shadcn/index';

import { useValueChannel } from '../z-form/use-value-channel';

interface ZTextareaProps extends Omit<
  React.ComponentProps<'textarea'>,
  'onChange' | 'onInput'
> {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
}

export const ZTextarea = React.forwardRef<HTMLTextAreaElement, ZTextareaProps>(
  (props, ref) => {
    const {
      className,
      value,
      defaultValue = '',
      onValueChange,
      ...rest
    } = props;

    const {
      value: currentValue,
      setValue,
      controlProps,
      rest: forwarded,
    } = useValueChannel<string, HTMLTextAreaElement>({
      value,
      defaultValue,
      onValueChange,
      ...rest,
      ref,
    });

    const handleChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
      setValue(event.target.value);
    };

    return (
      <Textarea
        {...(forwarded as React.ComponentProps<'textarea'>)}
        {...controlProps}
        className={cn('z-scrollbar', className)}
        value={currentValue}
        onChange={handleChange}
      />
    );
  },
);
ZTextarea.displayName = 'ZTextarea';
