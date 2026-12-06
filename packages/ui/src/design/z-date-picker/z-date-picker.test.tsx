import { render, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import dayjs from 'dayjs';
import type React from 'react';
import { describe, expect, it, vi } from 'vitest';
import zod from 'zod';

import { describeFormControlContract } from '../z-form/form-control-contract.test-utils';
import { ZDatePicker } from './z-date-picker';

vi.mock('@zcat/ui/shadcn/ui/popover', async () => {
  const React = await import('react');

  const PopoverContext = React.createContext<{
    open: boolean;
    onOpenChange?: (open: boolean) => void;
  }>({ open: false });

  const Popover = ({ open = false, onOpenChange, children }: any) =>
    React.createElement(
      PopoverContext.Provider,
      { value: { open, onOpenChange } },
      children,
    );

  const PopoverTrigger = ({ children, asChild }: any) => {
    const { open, onOpenChange } = React.useContext(PopoverContext);
    const toggle = () => onOpenChange?.(!open);
    if (asChild) {
      return React.cloneElement(children, { onClick: toggle });
    }
    return React.createElement(
      'button',
      { type: 'button', onClick: toggle },
      children,
    );
  };

  const PopoverContent = ({ children, ...props }: any) => {
    const { open } = React.useContext(PopoverContext);
    if (!open) {
      return null;
    }
    return React.createElement('div', props, children);
  };

  return {
    Popover,
    PopoverTrigger,
    PopoverContent,
    PopoverAnchor: ({ children }: any) => children,
  };
});

vi.mock('@zcat/ui/shadcn/ui/calendar', async () => {
  const React = await import('react');

  const Calendar = ({ selected, onSelect }: any) => {
    const days = [10, 15, 20, 25];
    return React.createElement(
      'div',
      { 'data-slot': 'calendar' },
      days.map((day) =>
        React.createElement(
          'button',
          {
            key: day,
            type: 'button',
            'aria-label': `day-${day}`,
            'data-selected':
              selected && selected.getDate() === day ? 'true' : undefined,
            onClick: () => onSelect?.(new Date(2024, 0, day)),
          },
          String(day),
        ),
      ),
    );
  };

  return { Calendar };
});

const trigger = (container: HTMLElement) =>
  container.querySelector<HTMLElement>('button')!;

describeFormControlContract<dayjs.Dayjs>('ZDatePicker', {
  schema: zod.any(),
  seed: dayjs('2024-01-15'),
  controlled: (props) => (
    <ZDatePicker
      {...(props as unknown as React.ComponentProps<typeof ZDatePicker>)}
    />
  ),
  uncontrolled: (props) => (
    <ZDatePicker
      {...(props as unknown as React.ComponentProps<typeof ZDatePicker>)}
    />
  ),
  interact: async (container) => {
    await userEvent.click(trigger(container));
    await userEvent.click(
      within(container).getByRole('button', { name: 'day-20' }),
    );
    return dayjs('2024-01-20');
  },
  display: (value) => value.format('YYYY-MM-DD'),
  readValue: (container) => trigger(container).textContent ?? '',
  focusElement: (container) => trigger(container),
  idElement: (container) => trigger(container),
  nameElement: (container) => trigger(container),
});

describe('ZDatePicker', () => {
  it('updates the trigger text after uncontrolled selection', async () => {
    const { container } = render(
      <ZDatePicker defaultValue={dayjs('2024-01-15')} />,
    );

    expect(trigger(container)).toHaveTextContent('2024-01-15');

    await userEvent.click(trigger(container));
    await userEvent.click(
      within(container).getByRole('button', { name: 'day-20' }),
    );

    expect(trigger(container)).toHaveTextContent('2024-01-20');
  });
});
