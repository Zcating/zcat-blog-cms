import dayjs from 'dayjs';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { useWatch } from 'react-hook-form';
import { z } from 'zod';

import { ZAvatar } from '../src/design/z-avatar';
import { ZCascader } from '../src/design/z-cascader';
import { ZCheckbox } from '../src/design/z-checkbox';
import { ZCollapsible } from '../src/design/z-collapsible';
import { ZDatePicker } from '../src/design/z-date-picker';
import { ZDialog } from '../src/design/z-dialog';
import { ZDrawer } from '../src/design/z-drawer';
import { createZForm } from '../src/design/z-form/create-z-form';
import { ZImageUpload } from '../src/design/z-image-upload';
import { ZInput } from '../src/design/z-input';
import { ZCodeCard, ZMarkdown } from '../src/design/z-markdown';
import { ZNotification } from '../src/design/z-notification';
import { ZPagination } from '../src/design/z-pagination';
import { ZSelect } from '../src/design/z-select';
import { ZTextarea } from '../src/design/z-textarea';
import { ZToggleGroup } from '../src/design/z-toggle-group';
import { ZTree } from '../src/design/z-tree';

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
      name: 'Grace Hopper',
      bio: 'Compiler pioneer',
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

const ValidationForm = createZForm(
  z.object({
    title: z
      .string()
      .min(1, 'Title is required')
      .transform((value) => value.trim()),
    email: z.string().email('Enter a valid email'),
  }),
);

function ValidationFormDemo() {
  const [submitted, setSubmitted] = React.useState('');
  const form = ValidationForm.useForm({
    defaultValues: { title: '', email: '' },
    onSubmit: (values) => {
      setSubmitted(JSON.stringify(values));
    },
  });

  return (
    <section data-testid="demo-form" style={{ display: 'grid', gap: '8px' }}>
      <ValidationForm form={form}>
        <ValidationForm.Items title="Profile section">
          <ValidationForm.Item label="Title" name="title">
            <ZInput />
          </ValidationForm.Item>
          <ValidationForm.Item label="Email" name="email">
            <ZInput />
          </ValidationForm.Item>
          <button type="submit">Submit form</button>
        </ValidationForm.Items>
      </ValidationForm>
      <output data-testid="state-form-submit">{submitted}</output>
    </section>
  );
}

function DialogDemo() {
  const [result, setResult] = React.useState('');
  const [showCloseCount, setShowCloseCount] = React.useState(0);

  return (
    <section data-testid="demo-dialog" style={{ display: 'grid', gap: '8px' }}>
      <button
        type="button"
        data-testid="dialog-alert-trigger"
        onClick={() => {
          void ZDialog.alert({
            title: 'Alert title',
            content: 'Alert body',
          }).then(() => setResult('alert-resolved'));
        }}
      >
        Open alert
      </button>
      <button
        type="button"
        data-testid="dialog-confirm-trigger"
        onClick={() => {
          void ZDialog.confirm({
            title: 'Confirm title',
            content: 'Confirm body',
          }).then((value) =>
            setResult(value ? 'confirm-true' : 'confirm-false'),
          );
        }}
      >
        Open confirm
      </button>
      <button
        type="button"
        data-testid="dialog-show-trigger"
        onClick={() => {
          ZDialog.show({
            title: 'Show title',
            content: 'Show body',
            footer: (props) => (
              <button type="button" onClick={props.onClose}>
                Close show
              </button>
            ),
            onClose: () => setShowCloseCount((count) => count + 1),
          });
        }}
      >
        Open show
      </button>
      <output data-testid="state-dialog">{result}</output>
      <output data-testid="state-dialog-close">{showCloseCount}</output>
    </section>
  );
}

function DrawerDemo() {
  const [result, setResult] = React.useState('');

  return (
    <section data-testid="demo-drawer" style={{ display: 'grid', gap: '8px' }}>
      <button
        type="button"
        data-testid="drawer-trigger"
        onClick={() => {
          ZDrawer.show({
            title: 'Drawer title',
            description: 'Drawer description',
            content: 'Drawer body',
            footer: (props) => (
              <button type="button" onClick={props.onClose}>
                Close drawer
              </button>
            ),
            onClose: () => setResult('drawer-closed'),
          });
        }}
      >
        Open drawer
      </button>
      <output data-testid="state-drawer">{result}</output>
    </section>
  );
}

const treeOptions = [
  {
    value: 'parent',
    label: 'Parent',
    children: [
      { value: 'child-1', label: 'Child 1' },
      { value: 'child-2', label: 'Child 2' },
    ],
  },
  { value: 'leaf', label: 'Leaf' },
];

function TreeDemo() {
  const [selected, setSelected] = React.useState('');

  return (
    <section data-testid="demo-tree" style={{ display: 'grid', gap: '8px' }}>
      <div data-testid="tree-expand">
        <ZTree options={treeOptions} />
      </div>
      <div data-testid="tree-select">
        <ZTree options={treeOptions} onSelect={(value) => setSelected(value)} />
      </div>
      <div data-testid="tree-default">
        <ZTree options={treeOptions} defaultExpandAll />
      </div>
      <output data-testid="state-tree">{selected}</output>
    </section>
  );
}

function NotificationDemo() {
  return (
    <section
      data-testid="demo-notification"
      style={{ display: 'grid', gap: '8px' }}
    >
      <button
        type="button"
        onClick={() => {
          void ZNotification.success('Saved successfully');
        }}
      >
        Show success toast
      </button>
      <button
        type="button"
        onClick={() => {
          void ZNotification.error('Something failed');
        }}
      >
        Show error toast
      </button>
    </section>
  );
}

function PaginationDemo() {
  const [page, setPage] = React.useState(1);

  return (
    <section
      data-testid="demo-pagination"
      style={{ display: 'grid', gap: '8px' }}
    >
      <div data-testid="pagination-controlled">
        <ZPagination
          page={page}
          totalPages={5}
          onPageChange={(next) => setPage(next)}
        />
      </div>
      <div data-testid="pagination-long">
        <ZPagination page={10} totalPages={20} />
      </div>
      <div data-testid="pagination-links">
        <ZPagination
          page={2}
          totalPages={5}
          getHref={(target) => `/posts?page=${target}`}
        />
      </div>
      <output data-testid="state-page">{page}</output>
    </section>
  );
}

const toggleOptions = [
  { value: 'one', label: 'One' },
  { value: 'two', label: 'Two' },
  { value: 'three', label: 'Three' },
];

function ToggleGroupDemo() {
  const [single, setSingle] = React.useState('');
  const [multiple, setMultiple] = React.useState<string[]>([]);

  return (
    <section data-testid="demo-toggle" style={{ display: 'grid', gap: '8px' }}>
      <div data-testid="toggle-single">
        <ZToggleGroup
          type="single"
          value={single}
          onValueChange={setSingle}
          options={toggleOptions}
        />
      </div>
      <div data-testid="toggle-multiple">
        <ZToggleGroup
          type="multiple"
          value={multiple}
          onValueChange={setMultiple}
          options={toggleOptions}
        />
      </div>
      <output data-testid="state-toggle-single">{single}</output>
      <output data-testid="state-toggle-multiple">{multiple.join(',')}</output>
    </section>
  );
}

function CollapsibleDemo() {
  const [open, setOpen] = React.useState(false);

  return (
    <section
      data-testid="demo-collapsible"
      style={{ display: 'grid', gap: '8px' }}
    >
      <div data-testid="collapsible-uncontrolled">
        <ZCollapsible trigger={<span>Details</span>}>
          <p>Hidden details</p>
        </ZCollapsible>
      </div>
      <div data-testid="collapsible-controlled">
        <ZCollapsible
          open={open}
          onOpenChange={setOpen}
          trigger={<span>Controlled details</span>}
        >
          <p>Controlled content</p>
        </ZCollapsible>
      </div>
      <output data-testid="state-collapsible">{open ? 'true' : 'false'}</output>
    </section>
  );
}

const markdownContent = [
  '# Hello Markdown',
  '',
  'A paragraph with **bold** text.',
  '',
  '- First item',
  '- Second item',
  '',
  '```ts',
  'const answer = 42;',
  '```',
  '',
  '```think',
  'Considered options.',
  '```',
].join('\n');

function MarkdownDemo() {
  return (
    <section data-testid="demo-markdown">
      <ZMarkdown content={markdownContent} />
    </section>
  );
}

function CodeCardDemo() {
  return (
    <section data-testid="demo-code-card">
      <ZCodeCard language="ts">{'const direct = 1;'}</ZCodeCard>
    </section>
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
      <ValidationFormDemo />
      <DialogDemo />
      <DrawerDemo />
      <TreeDemo />
      <NotificationDemo />
      <PaginationDemo />
      <ToggleGroupDemo />
      <CollapsibleDemo />
      <MarkdownDemo />
      <CodeCardDemo />
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
