import dayjs from 'dayjs';
import { ChevronDownIcon } from 'lucide-react';
import React from 'react';

import { Button } from '@zcat/ui/shadcn/ui/button';
import { Calendar } from '@zcat/ui/shadcn/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@zcat/ui/shadcn/ui/popover';

import { useValueChannel } from '../z-form/use-value-channel';

interface ZDatePickerProps {
  defaultValue?: dayjs.Dayjs;
  value?: dayjs.Dayjs;
  onValueChange?: (date: dayjs.Dayjs) => void;
  placeholder?: string;
  onBlur?: React.FocusEventHandler<HTMLButtonElement>;
  ref?: React.Ref<HTMLButtonElement>;
  id?: string;
  name?: string;
  [key: `aria-${string}`]: unknown;
}

export function ZDatePicker({
  defaultValue,
  value,
  onValueChange,
  placeholder,
  ...rest
}: ZDatePickerProps) {
  const {
    value: currentValue,
    setValue,
    controlProps,
  } = useValueChannel<dayjs.Dayjs | undefined, HTMLButtonElement>({
    value,
    defaultValue,
    onValueChange: (nextValue) => {
      if (nextValue && nextValue.isValid()) {
        onValueChange?.(nextValue);
      }
    },
    ...rest,
  });

  const selectedDate = React.useMemo(
    () => currentValue?.toDate(),
    [currentValue],
  );
  const onSelect = (date: Date) => {
    setOpen(false);
    setValue(dayjs(date));
  };

  const [open, setOpen] = React.useState(false);
  const placeholderText = placeholder ?? '选择日期';
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className="w-48 justify-between font-normal"
          {...controlProps}
        >
          {currentValue ? currentValue.format('YYYY-MM-DD') : placeholderText}
          <ChevronDownIcon className="size-4 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto overflow-hidden p-0" align="start">
        <Calendar
          required
          mode="single"
          captionLayout="dropdown"
          selected={selectedDate}
          onSelect={onSelect}
        />
      </PopoverContent>
    </Popover>
  );
}
