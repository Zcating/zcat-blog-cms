import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import zod from 'zod';

import { createZForm } from './create-z-form';

const LABEL = 'Contract field';
const FIELD = 'contractField';
const ID = 'contract-id';
const NAME = 'contract-name';

export interface FormControlProbeProps<T> {
  value?: T;
  defaultValue?: T;
  onValueChange?: (value: T) => void;
  onBlur?: React.FocusEventHandler<HTMLElement>;
  onChange?: React.ChangeEventHandler<HTMLElement>;
  onInput?: React.FormEventHandler<HTMLElement>;
  ref?: React.Ref<HTMLElement>;
  id?: string;
  name?: string;
  'aria-label'?: string;
  'data-testid'?: string;
  [key: string]: unknown;
}

export interface FormControlContractFixture<T> {
  schema: zod.ZodType<T>;
  seed: T;
  controlled: (props: FormControlProbeProps<T>) => React.ReactElement;
  uncontrolled: (props: FormControlProbeProps<T>) => React.ReactElement;
  interact: (container: HTMLElement) => Promise<T>;
  display: (value: T) => string;
  readValue: (container: HTMLElement) => string;
  focusElement: (container: HTMLElement) => HTMLElement;
  idElement: (container: HTMLElement) => HTMLElement;
  nameElement: (container: HTMLElement) => HTMLElement;
  formatValue?: (value: T) => string;
}

function expectNoControlledWarning(spy: { mock: { calls: unknown[][] } }) {
  const messages = spy.mock.calls.flat().join(' ');
  expect(messages).not.toMatch(/controlled|uncontrolled/i);
}

export function describeFormControlContract<T>(
  name: string,
  fixture: FormControlContractFixture<T>,
) {
  const contractSchema = zod.object({ [FIELD]: fixture.schema });
  const ContractForm = createZForm(contractSchema as any);
  const formatValue = fixture.formatValue ?? String;

  function FormMount(props: {
    onChange: React.ChangeEventHandler<HTMLElement>;
    onInput: React.FormEventHandler<HTMLElement>;
  }) {
    const form = ContractForm.useForm({
      onSubmit: () => {},
      defaultValues: { [FIELD]: fixture.seed },
    });

    return (
      <ContractForm form={form}>
        <ContractForm.Item label={LABEL} name={FIELD}>
          {fixture.controlled({
            onChange: props.onChange,
            onInput: props.onInput,
          })}
        </ContractForm.Item>
        <button
          type="button"
          data-testid="contract-focus"
          onClick={() => form.instance.setFocus(FIELD)}
        >
          focus
        </button>
        <output data-testid="contract-value">
          {formatValue(form.instance.watch(FIELD) as T)}
        </output>
        <output data-testid="contract-touched">
          {String(!!form.instance.formState.touchedFields[FIELD])}
        </output>
      </ContractForm>
    );
  }

  describe(`${name} form control contract`, () => {
    describe('standalone controlled', () => {
      it('renders the controlled value', () => {
        const { container } = render(
          fixture.controlled({ value: fixture.seed }),
        );

        expect(fixture.readValue(container)).toBe(
          fixture.display(fixture.seed),
        );
      });

      it('reports the value through onValueChange', async () => {
        const onValueChange = vi.fn();
        const { container } = render(
          fixture.controlled({ value: fixture.seed, onValueChange }),
        );

        const expected = await fixture.interact(container);

        expect(onValueChange).toHaveBeenLastCalledWith(expected);
      });

      it('never fires injected onChange or onInput', async () => {
        const onChange = vi.fn();
        const onInput = vi.fn();
        const { container } = render(
          fixture.controlled({
            value: fixture.seed,
            onChange,
            onInput,
          }),
        );

        await fixture.interact(container);

        expect(onChange).not.toHaveBeenCalled();
        expect(onInput).not.toHaveBeenCalled();
      });

      it('forwards onBlur to the control element', () => {
        const onBlur = vi.fn();
        const { container } = render(
          fixture.controlled({ value: fixture.seed, onBlur }),
        );

        fireEvent.blur(fixture.focusElement(container));

        expect(onBlur).toHaveBeenCalledTimes(1);
      });

      it('focuses the expected element through ref.current', () => {
        const ref = React.createRef<HTMLElement>();
        const { container } = render(
          fixture.controlled({ value: fixture.seed, ref }),
        );
        const expected = fixture.focusElement(container);

        ref.current?.focus();

        expect(ref.current).toBe(expected);
        expect(document.activeElement).toBe(expected);
      });

      it('lands id on the focusable element and associates the label', () => {
        const { container } = render(
          <>
            <label htmlFor={ID}>{LABEL}</label>
            {fixture.controlled({ id: ID })}
          </>,
        );
        const expected = fixture.idElement(container);

        expect(expected).toHaveAttribute('id', ID);
        expect(screen.getByLabelText(LABEL)).toBe(expected);
      });

      it('lands name on the control element', () => {
        const { container } = render(fixture.controlled({ name: NAME }));

        expect(fixture.nameElement(container)).toHaveAttribute('name', NAME);
      });

      it('does not warn about controlled or uncontrolled values', async () => {
        const consoleError = vi
          .spyOn(console, 'error')
          .mockImplementation(() => {});

        try {
          const { container } = render(
            fixture.controlled({
              value: fixture.seed,
              onValueChange: () => {},
            }),
          );

          await fixture.interact(container);

          expectNoControlledWarning(consoleError);
        } finally {
          consoleError.mockRestore();
        }
      });
    });

    describe('standalone uncontrolled', () => {
      it('seeds the value from defaultValue', () => {
        const { container } = render(
          fixture.uncontrolled({ defaultValue: fixture.seed }),
        );

        expect(fixture.readValue(container)).toBe(
          fixture.display(fixture.seed),
        );
      });

      it('updates the value from defaultValue after interaction', async () => {
        const onValueChange = vi.fn();
        const { container } = render(
          fixture.uncontrolled({
            defaultValue: fixture.seed,
            onValueChange,
          }),
        );

        const expected = await fixture.interact(container);

        expect(fixture.readValue(container)).toBe(fixture.display(expected));
        expect(onValueChange).toHaveBeenLastCalledWith(expected);
      });

      it('never fires injected onChange or onInput', async () => {
        const onChange = vi.fn();
        const onInput = vi.fn();
        const { container } = render(
          fixture.uncontrolled({
            defaultValue: fixture.seed,
            onChange,
            onInput,
          }),
        );

        await fixture.interact(container);

        expect(onChange).not.toHaveBeenCalled();
        expect(onInput).not.toHaveBeenCalled();
      });

      it('does not warn about controlled or uncontrolled values', async () => {
        const consoleError = vi
          .spyOn(console, 'error')
          .mockImplementation(() => {});

        try {
          const { container } = render(
            fixture.uncontrolled({
              defaultValue: fixture.seed,
              onValueChange: () => {},
            }),
          );

          await fixture.interact(container);

          expectNoControlledWarning(consoleError);
        } finally {
          consoleError.mockRestore();
        }
      });
    });

    describe('inside ZFormItem', () => {
      it('syncs the value through the injected channel', async () => {
        const onChange = vi.fn();
        const onInput = vi.fn();
        const { container } = render(
          <FormMount onChange={onChange} onInput={onInput} />,
        );
        const expected = await fixture.interact(container);

        expect(screen.getByTestId('contract-value')).toHaveTextContent(
          formatValue(expected),
        );
        expect(onChange).not.toHaveBeenCalled();
        expect(onInput).not.toHaveBeenCalled();
      });

      it('lands name and associates the label', () => {
        const { container } = render(
          <FormMount onChange={() => {}} onInput={() => {}} />,
        );

        expect(screen.getByLabelText(LABEL)).toBe(
          fixture.focusElement(container),
        );
        expect(fixture.nameElement(container)).toHaveAttribute('name', FIELD);
      });

      it('marks the field touched when the focus element blurs', async () => {
        const { container } = render(
          <FormMount onChange={() => {}} onInput={() => {}} />,
        );

        expect(screen.getByTestId('contract-touched')).toHaveTextContent(
          'false',
        );

        fireEvent.blur(fixture.focusElement(container));

        await waitFor(() => {
          expect(screen.getByTestId('contract-touched')).toHaveTextContent(
            'true',
          );
        });
      });

      it('moves focus to the focus element through setFocus', async () => {
        const { container } = render(
          <FormMount onChange={() => {}} onInput={() => {}} />,
        );

        await userEvent.click(screen.getByTestId('contract-focus'));

        expect(document.activeElement).toBe(fixture.focusElement(container));
      });

      it('does not warn about controlled or uncontrolled values', async () => {
        const consoleError = vi
          .spyOn(console, 'error')
          .mockImplementation(() => {});

        try {
          const { container } = render(
            <FormMount onChange={() => {}} onInput={() => {}} />,
          );

          await fixture.interact(container);

          expectNoControlledWarning(consoleError);
        } finally {
          consoleError.mockRestore();
        }
      });
    });
  });
}
