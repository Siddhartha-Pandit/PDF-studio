import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Bookmark } from 'lucide-react';
import type { ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  Badge,
  Button,
  Checkbox,
  ColorSwatch,
  Dialog,
  Divider,
  IconButton,
  Input,
  Kbd,
  Menu,
  Popover,
  ScrollArea,
  Select,
  Skeleton,
  Slider,
  Spinner,
  Switch,
  Tabs,
  Toast,
  Tooltip,
} from './index';

function renderInTheme(theme: 'light' | 'dark', ui: ReactElement) {
  document.documentElement.setAttribute('data-theme', theme);
  return render(
    <div data-theme={theme}>
      <Tooltip.Provider>
        <Toast.Provider>
          {ui}
          <Toast.Viewport />
        </Toast.Provider>
      </Tooltip.Provider>
    </div>,
  );
}

describe.each(['light', 'dark'] as const)('Primitives in %s theme', (theme) => {
  it('renders Button and supports keyboard activation', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    renderInTheme(theme, <Button onClick={onClick}>Save PDF</Button>);

    const btn = screen.getByRole('button', { name: 'Save PDF' });
    btn.focus();
    await user.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('renders IconButton with aria-pressed', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    renderInTheme(
      theme,
      <IconButton aria-label="Bookmark" active onClick={onClick}>
        <Bookmark size={16} />
      </IconButton>,
    );

    const btn = screen.getByRole('button', { name: 'Bookmark' });
    expect(btn).toHaveAttribute('aria-pressed', 'true');
    await user.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('renders Input, Checkbox, Switch, Slider, ColorSwatch', async () => {
    const user = userEvent.setup();
    const onSwatch = vi.fn();
    renderInTheme(
      theme,
      <div>
        <Input aria-label="Page number" placeholder="1" />
        <Checkbox aria-label="Include notes" />
        <Switch aria-label="Dark pages" />
        <Slider defaultValue={[50]} thumbLabel="Zoom" />
        <ColorSwatch color="#FDE047" label="Yellow" selected onClick={onSwatch} />
      </div>,
    );

    const input = screen.getByLabelText('Page number');
    await user.type(input, '12');
    expect(input).toHaveValue('12');

    const checkbox = screen.getByRole('checkbox', { name: 'Include notes' });
    await user.click(checkbox);
    expect(checkbox).toBeChecked();

    const switchEl = screen.getByRole('switch', { name: 'Dark pages' });
    await user.click(switchEl);
    expect(switchEl).toHaveAttribute('aria-checked', 'true');

    expect(screen.getByRole('slider', { name: 'Zoom' })).toBeInTheDocument();

    const swatch = screen.getByRole('button', { name: 'Yellow' });
    await user.click(swatch);
    expect(onSwatch).toHaveBeenCalledTimes(1);
  });

  it('renders Badge, Kbd, Divider, Spinner, Skeleton, ScrollArea', () => {
    renderInTheme(
      theme,
      <div>
        <Badge>Editing</Badge>
        <Kbd>Ctrl+E</Kbd>
        <Divider />
        <Spinner label="Loading PDF" />
        <Skeleton data-testid="skel" />
        <ScrollArea className="h-12">Scrollable content</ScrollArea>
      </div>,
    );

    expect(screen.getByText('Editing')).toBeInTheDocument();
    expect(screen.getByText('Ctrl+E')).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Loading PDF' })).toBeInTheDocument();
    expect(screen.getByTestId('skel')).toBeInTheDocument();
    expect(screen.getByText('Scrollable content')).toBeInTheDocument();
  });

  it('renders Dialog, Popover, Menu, Select, Tabs, Tooltip, Toast', async () => {
    const user = userEvent.setup();
    renderInTheme(
      theme,
      <div>
        <Tabs defaultValue="a">
          <Tabs.List>
            <Tabs.Trigger value="a">Tab A</Tabs.Trigger>
            <Tabs.Trigger value="b">Tab B</Tabs.Trigger>
          </Tabs.List>
          <Tabs.Content value="a">Panel A</Tabs.Content>
          <Tabs.Content value="b">Panel B</Tabs.Content>
        </Tabs>

        <Select defaultValue="100">
          <Select.Trigger aria-label="Zoom select">
            <Select.Value />
          </Select.Trigger>
          <Select.Content>
            <Select.Item value="100">100%</Select.Item>
          </Select.Content>
        </Select>

        <Dialog>
          <Dialog.Trigger asChild>
            <Button>Open Modal</Button>
          </Dialog.Trigger>
          <Dialog.Content>
            <Dialog.Header>
              <Dialog.Title>Modal Title</Dialog.Title>
              <Dialog.Description>Modal Description</Dialog.Description>
            </Dialog.Header>
          </Dialog.Content>
        </Dialog>

        <Popover>
          <Popover.Trigger asChild>
            <Button>Open Info</Button>
          </Popover.Trigger>
          <Popover.Content>Popover body</Popover.Content>
        </Popover>

        <Menu>
          <Menu.Trigger asChild>
            <Button>Open Actions</Button>
          </Menu.Trigger>
          <Menu.Content>
            <Menu.Item>Rename</Menu.Item>
          </Menu.Content>
        </Menu>

        <Tooltip content="Helpful tip">
          <Button>Tip Target</Button>
        </Tooltip>

        <Toast open>
          <Toast.Title>Saved</Toast.Title>
        </Toast>
      </div>,
    );

    await user.click(screen.getByRole('tab', { name: 'Tab B' }));
    expect(screen.getByText('Panel B')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Open Modal' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');

    await user.click(screen.getByRole('button', { name: 'Open Info' }));
    expect(screen.getByText('Popover body')).toBeInTheDocument();

    expect(screen.getByText('Saved')).toBeInTheDocument();
  });
});
