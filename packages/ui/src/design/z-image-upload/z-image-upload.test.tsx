import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  expectTypeOf,
  it,
  vi,
} from 'vitest';
import zod from 'zod';

import { describeFormControlContract } from '../z-form/form-control-contract.test-utils';
import { ZImageUpload } from './z-image-upload';

const BLOB_URL = 'blob:zcat-mock-url';

let originalCreateObjectURL: typeof URL.createObjectURL;

function createFile(name = 'photo.png', type = 'image/png') {
  return new File(['mock'], name, { type });
}

function ControlledHarness(props: {
  onValueChange: (url: string) => void;
  initialUrl?: string;
}) {
  const [url, setUrl] = React.useState(props.initialUrl ?? '');

  return (
    <>
      <ZImageUpload
        value={url}
        onValueChange={(next) => {
          props.onValueChange(next);
          setUrl(next);
        }}
      />
      <output data-testid="controlled-url">{url}</output>
    </>
  );
}

const REMOVE_LABEL = '移除图片';

function queryRemove() {
  return screen.queryByRole('button', { name: REMOVE_LABEL });
}

function getFileInput(container: HTMLElement) {
  return container.querySelector('input[type="file"]') as HTMLInputElement;
}

function getPreview(container: HTMLElement) {
  return container.querySelector(
    'button[aria-label="上传图片"]',
  ) as HTMLElement;
}

beforeEach(() => {
  originalCreateObjectURL = URL.createObjectURL;
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    writable: true,
    value: vi.fn(() => BLOB_URL),
  });
});

afterEach(() => {
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    writable: true,
    value: originalCreateObjectURL,
  });
});

describeFormControlContract<string>('ZImageUpload', {
  schema: zod.string(),
  seed: '',
  controlled: (props) => (
    <ZImageUpload
      {...(props as unknown as React.ComponentProps<typeof ZImageUpload>)}
    />
  ),
  uncontrolled: (props) => (
    <ZImageUpload
      {...(props as unknown as React.ComponentProps<typeof ZImageUpload>)}
    />
  ),
  interact: async (container) => {
    await userEvent.upload(getFileInput(container), createFile());
    return BLOB_URL;
  },
  display: (value) => value,
  readValue: (container) =>
    container.querySelector('img')?.getAttribute('src') ?? '',
  focusElement: (container) => getPreview(container),
  idElement: (container) => getPreview(container),
  nameElement: (container) => getFileInput(container),
});

describe('ZImageUpload onValueChange 派发次数', () => {
  it('非受控：选中一张图片后 onValueChange 只被调用一次', async () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <ZImageUpload onValueChange={onValueChange} />,
    );

    const input = container.querySelector('input[type="file"]');
    expect(input).toBeInTheDocument();
    await userEvent.upload(input as HTMLInputElement, createFile());

    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith(BLOB_URL);
    expect(container.querySelector('img')).toHaveAttribute('src', BLOB_URL);
  });

  it('受控：选中一张图片后 onValueChange 只被调用一次', async () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <ControlledHarness onValueChange={onValueChange} />,
    );

    const input = container.querySelector('input[type="file"]');
    expect(input).toBeInTheDocument();
    await userEvent.upload(input as HTMLInputElement, createFile());

    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith(BLOB_URL);
    expect(screen.getByTestId('controlled-url')).toHaveTextContent(BLOB_URL);
  });
});

describe('ZImageUpload 移除图片', () => {
  it('空状态不渲染移除按钮', () => {
    render(<ZImageUpload onValueChange={vi.fn()} />);

    expect(queryRemove()).not.toBeInTheDocument();
  });

  it('有值时渲染移除按钮，是真实的 button', async () => {
    const { container } = render(<ZImageUpload onValueChange={vi.fn()} />);

    await userEvent.upload(getFileInput(container), createFile());

    const remove = queryRemove();
    expect(remove).toBeInTheDocument();
    expect(remove).toHaveAttribute('type', 'button');
    expect(remove).toHaveAttribute('aria-label', REMOVE_LABEL);
  });

  it('非受控：点击移除只回调一次 onValueChange("") 并回到空状态', async () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <ZImageUpload onValueChange={onValueChange} />,
    );

    await userEvent.upload(getFileInput(container), createFile());
    expect(onValueChange).toHaveBeenCalledTimes(1);

    await userEvent.click(queryRemove() as HTMLElement);

    expect(onValueChange).toHaveBeenCalledTimes(2);
    expect(onValueChange).toHaveBeenLastCalledWith('');
    expect(container.querySelector('img')).not.toBeInTheDocument();
  });

  it('受控：点击移除只回调一次 onValueChange("") 并清空受控值', async () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <ControlledHarness onValueChange={onValueChange} />,
    );

    await userEvent.upload(getFileInput(container), createFile());
    expect(onValueChange).toHaveBeenCalledTimes(1);

    await userEvent.click(queryRemove() as HTMLElement);

    expect(onValueChange).toHaveBeenCalledTimes(2);
    expect(onValueChange).toHaveBeenLastCalledWith('');
    expect(screen.getByTestId('controlled-url')).toHaveTextContent('');
    expect(container.querySelector('img')).not.toBeInTheDocument();
  });

  it('点击移除不会打开文件选择器', async () => {
    const { container } = render(<ZImageUpload onValueChange={vi.fn()} />);
    const input = getFileInput(container);
    await userEvent.upload(input, createFile());

    const inputClick = vi.spyOn(input, 'click');
    await userEvent.click(queryRemove() as HTMLElement);

    expect(inputClick).not.toHaveBeenCalled();
    inputClick.mockRestore();
  });

  it('键盘 Enter 移除只回调一次且不打开文件选择器', async () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <ZImageUpload onValueChange={onValueChange} />,
    );
    const input = getFileInput(container);
    await userEvent.upload(input, createFile());

    const inputClick = vi.spyOn(input, 'click');
    const remove = queryRemove() as HTMLElement;
    remove.focus();
    expect(remove).toHaveFocus();
    await userEvent.keyboard('{Enter}');

    expect(onValueChange).toHaveBeenCalledTimes(2);
    expect(onValueChange).toHaveBeenLastCalledWith('');
    expect(inputClick).not.toHaveBeenCalled();
    inputClick.mockRestore();
  });

  it('键盘 Space 移除只回调一次且不打开文件选择器', async () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <ZImageUpload onValueChange={onValueChange} />,
    );
    const input = getFileInput(container);
    await userEvent.upload(input, createFile());

    const inputClick = vi.spyOn(input, 'click');
    (queryRemove() as HTMLElement).focus();
    await userEvent.keyboard(' ');

    expect(onValueChange).toHaveBeenCalledTimes(2);
    expect(onValueChange).toHaveBeenLastCalledWith('');
    expect(inputClick).not.toHaveBeenCalled();
    inputClick.mockRestore();
  });

  it('移除按钮聚焦时 Enter/Space 不冒泡到预览区打开文件选择器', async () => {
    const { container } = render(
      <ZImageUpload value={BLOB_URL} onValueChange={vi.fn()} />,
    );
    const input = getFileInput(container);
    const inputClick = vi.spyOn(input, 'click');
    const remove = queryRemove() as HTMLElement;

    remove.focus();
    await userEvent.keyboard('{Enter}');
    expect(inputClick).not.toHaveBeenCalled();

    remove.focus();
    await userEvent.keyboard(' ');
    expect(inputClick).not.toHaveBeenCalled();

    inputClick.mockRestore();
  });

  it('disabled 时移除按钮不可用，清空不会发生', async () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <ZImageUpload value={BLOB_URL} onValueChange={onValueChange} disabled />,
    );

    const inputClick = vi.spyOn(getFileInput(container), 'click');
    const remove = queryRemove() as HTMLButtonElement;
    expect(remove).toBeInTheDocument();
    expect(remove).toBeDisabled();

    await userEvent.click(remove);

    expect(onValueChange).not.toHaveBeenCalled();
    expect(inputClick).not.toHaveBeenCalled();
    inputClick.mockRestore();
  });
});

const OBJECT_KEY = 'user/1791344177028-3655128.png';
const HTTPS_URL = 'https://example.com/photo.png';

describe('ZImageUpload 预览源可渲染性', () => {
  it('裸对象 key 渲染占位图标，不发起图片请求', () => {
    const { container } = render(
      <ZImageUpload value={OBJECT_KEY} onValueChange={vi.fn()} />,
    );

    expect(container.querySelector('img')).not.toBeInTheDocument();
    expect(queryRemove()).toBeInTheDocument();
  });

  it('blob: 值仍然渲染预览', () => {
    const { container } = render(
      <ZImageUpload value={BLOB_URL} onValueChange={vi.fn()} />,
    );

    expect(container.querySelector('img')).toHaveAttribute('src', BLOB_URL);
  });

  it('https: 值仍然渲染预览', () => {
    const { container } = render(
      <ZImageUpload value={HTTPS_URL} onValueChange={vi.fn()} />,
    );

    expect(container.querySelector('img')).toHaveAttribute('src', HTTPS_URL);
  });

  it('裸对象 key 时移除按钮仍然渲染并只回调一次 onValueChange("")', async () => {
    const onValueChange = vi.fn();
    render(<ZImageUpload value={OBJECT_KEY} onValueChange={onValueChange} />);

    const remove = queryRemove();
    expect(remove).toBeInTheDocument();
    await userEvent.click(remove as HTMLElement);

    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith('');
  });

  it('值不可渲染时不触发 onValueChange，也不改写受控值', () => {
    const onValueChange = vi.fn();
    render(
      <ControlledHarness
        onValueChange={onValueChange}
        initialUrl={OBJECT_KEY}
      />,
    );

    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByTestId('controlled-url')).toHaveTextContent(OBJECT_KEY);
  });

  it('disabled 时裸对象 key 的移除按钮仍然不可用', async () => {
    const onValueChange = vi.fn();
    render(
      <ZImageUpload
        value={OBJECT_KEY}
        onValueChange={onValueChange}
        disabled
      />,
    );

    const remove = queryRemove() as HTMLButtonElement;
    expect(remove).toBeInTheDocument();
    expect(remove).toBeDisabled();

    await userEvent.click(remove);

    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe('ZImageUpload 预览区可聚焦', () => {
  it('预览区可聚焦并通过 Enter/Space 打开文件选择器', async () => {
    const { container } = render(<ZImageUpload onValueChange={vi.fn()} />);
    const input = getFileInput(container);
    const preview = getPreview(container);

    expect(preview).toHaveAttribute('type', 'button');
    expect(preview).toHaveAttribute('aria-label');

    const inputClick = vi.spyOn(input, 'click');
    preview.focus();
    expect(preview).toHaveFocus();

    await userEvent.keyboard('{Enter}');
    expect(inputClick).toHaveBeenCalledTimes(1);

    await userEvent.keyboard(' ');
    expect(inputClick).toHaveBeenCalledTimes(2);

    inputClick.mockRestore();
  });

  it('id 与 aria-* 落在预览区，name 落在隐藏 file input', () => {
    const { container } = render(
      <ZImageUpload
        id="upload-id"
        name="upload-name"
        aria-describedby="upload-desc"
      />,
    );

    const preview = getPreview(container);
    expect(preview).toHaveAttribute('id', 'upload-id');
    expect(preview).toHaveAttribute('aria-describedby', 'upload-desc');
    expect(getFileInput(container)).toHaveAttribute('name', 'upload-name');
  });

  it('预览按钮可被 label 关联', () => {
    render(
      <>
        <label htmlFor="upload-label-id">封面图</label>
        <ZImageUpload id="upload-label-id" />
      </>,
    );

    expect(screen.getByLabelText('封面图')).toBe(
      screen.getByRole('button', { name: '上传图片' }),
    );
  });
});

describe('ZImageUpload 公共 props', () => {
  it('只提供 onValueChange，不提供 DOM 事件级变更通道', () => {
    expectTypeOf<React.ComponentProps<typeof ZImageUpload>>().toHaveProperty(
      'onValueChange',
    );
    expectTypeOf<
      React.ComponentProps<typeof ZImageUpload>
    >().not.toHaveProperty('onChange');
  });
});
