import dayjs from 'dayjs';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { useWatch } from 'react-hook-form';
import { z } from 'zod';

import { ZAvatar } from '../src/design/z-avatar';
import { ZCascader } from '../src/design/z-cascader';
import { ZCheckbox } from '../src/design/z-checkbox';
import { ZDatePicker } from '../src/design/z-date-picker';
import { createZForm } from '../src/design/z-form/create-z-form';
import { ZImageUpload } from '../src/design/z-image-upload';
import { ZInput } from '../src/design/z-input';
import { ZSelect } from '../src/design/z-select';
import { ZTextarea } from '../src/design/z-textarea';

const DemoForm = createZForm(
  z.object({
    name: z.string(),
    bio: z.string(),
    agreed: z.boolean(),
    fruit: z.string().optional(),
    birthDate: z.any().optional(),
    area: z.array(z.string()).optional(),
    avatar: z.string().optional(),
  }),
);

const fruitOptions = [
  { value: 'apple', label: 'Apple' },
  { value: 'banana', label: 'Banana' },
];

const areaOptions = [
  { value: 'a', label: 'A', children: [{ value: 'a1', label: 'A1' }] },
];

const areaLabels = new Map<string, string>();
for (const option of areaOptions) {
  areaLabels.set(option.value, option.label);
  for (const child of option.children) {
    areaLabels.set(child.value, child.label);
  }
}

function formatArea(value?: string[]) {
  if (!value || value.length === 0) {
    return '';
  }
  return value.map((item) => areaLabels.get(item) ?? item).join(' / ');
}

function FormDemo() {
  const form = DemoForm.useForm({
    defaultValues: {
      name: '',
      bio: '',
      agreed: false,
      fruit: undefined,
      birthDate: undefined,
      area: [],
      avatar: '',
    },
    onSubmit: () => {},
  });

  const control = form.instance.control;
  const name = useWatch({ control, name: 'name' });
  const bio = useWatch({ control, name: 'bio' });
  const agreed = useWatch({ control, name: 'agreed' });
  const fruit = useWatch({ control, name: 'fruit' });
  const birthDate = useWatch({ control, name: 'birthDate' });
  const area = useWatch({ control, name: 'area' });
  const avatar = useWatch({ control, name: 'avatar' });

  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      <DemoForm form={form}>
        <DemoForm.Item label="Name" name="name">
          <ZInput />
        </DemoForm.Item>
        <DemoForm.Item label="Bio" name="bio">
          <ZTextarea />
        </DemoForm.Item>
        <DemoForm.Item label="Agree" name="agreed">
          <ZCheckbox />
        </DemoForm.Item>
        <DemoForm.Item label="Fruit" name="fruit">
          <ZSelect options={fruitOptions} placeholder="Pick a fruit" />
        </DemoForm.Item>
        <DemoForm.Item label="Birth date" name="birthDate">
          <ZDatePicker />
        </DemoForm.Item>
        <DemoForm.Item label="Area" name="area">
          <ZCascader options={areaOptions} />
        </DemoForm.Item>
        <DemoForm.Item label="Avatar" name="avatar">
          <ZImageUpload />
        </DemoForm.Item>
      </DemoForm>
      <div style={{ display: 'grid', gap: '4px' }}>
        <output data-testid="state-name">{name ?? ''}</output>
        <output data-testid="state-bio">{bio ?? ''}</output>
        <output data-testid="state-agreed">{agreed ? 'true' : 'false'}</output>
        <output data-testid="state-fruit">{fruit ?? ''}</output>
        <output data-testid="state-date">
          {birthDate ? dayjs(birthDate).format('YYYY-MM-DD') : ''}
        </output>
        <output data-testid="state-area">{formatArea(area)}</output>
        <output data-testid="state-avatar">{avatar ?? ''}</output>
      </div>
    </div>
  );
}

function App() {
  return (
    <div style={{ padding: '20px', display: 'grid', gap: '20px' }}>
      <h1>ZAvatar E2E Test Page</h1>
      <ZAvatar data-testid="z-avatar" alt="Default avatar" fallback="ZA" />
      <ZAvatar
        data-testid="z-avatar-fallback"
        alt="Fallback avatar"
        fallback="Fallback"
      />
      <FormDemo />
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
