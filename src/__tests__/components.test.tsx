import { fireEvent, render, screen } from '@testing-library/react-native';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { SectionHeader } from '@/components/section-header';
import { StatCard } from '@/components/stat-card';
import { TaskRow } from '@/components/task-row';

describe('Button', () => {
  it('renders its label and handles presses', async () => {
    const onPress = jest.fn();

    await render(<Button onPress={onPress} title="Save" />);
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('exposes a disabled accessibility state', async () => {
    await render(<Button disabled onPress={jest.fn()} title="Save" />);

    expect(screen.getByRole('button', { name: 'Save' }).props.accessibilityState).toMatchObject({
      disabled: true,
    });
  });
});

describe('TaskRow', () => {
  it('renders status metadata and handles presses', async () => {
    const onPress = jest.fn();

    await render(
      <TaskRow meta="Due today" onPress={onPress} status="todo" title="Draft report" />,
    );

    expect(screen.getByText('Draft report')).toBeTruthy();
    expect(screen.getByText('Due today')).toBeTruthy();
    expect(screen.getByText('To do')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Draft report, To do' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('SectionHeader', () => {
  it('renders an accessible action when provided', async () => {
    const onActionPress = jest.fn();

    await render(
      <SectionHeader
        actionLabel="View all"
        onActionPress={onActionPress}
        title="Recent activity"
      />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'View all' }));
    expect(onActionPress).toHaveBeenCalledTimes(1);
  });
});

describe('presentational components', () => {
  it('renders stat cards and empty states', async () => {
    await render(
      <>
        <StatCard helper="of 5 planned" label="Focus sessions" value="3" />
        <EmptyState body="Add a task to begin." title="No tasks yet" />
      </>,
    );

    expect(screen.getByText('Focus sessions')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.getByText('of 5 planned')).toBeTruthy();
    expect(screen.getByText('No tasks yet')).toBeTruthy();
    expect(screen.getByText('Add a task to begin.')).toBeTruthy();
  });
});
