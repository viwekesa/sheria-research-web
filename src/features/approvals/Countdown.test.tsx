import { act, render, screen } from '@testing-library/react';
import { Countdown, formatRemaining } from './Countdown';

describe('Countdown', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('formats time left', () => {
    expect(formatRemaining(90_000)).toBe('1:30');
    expect(formatRemaining(5_000)).toBe('0:05');
    expect(formatRemaining(-3)).toBe('0:00');
  });

  it('counts down visibly each second', () => {
    render(<Countdown expiresAt="2026-01-01T00:02:00Z" />);
    expect(screen.getByText('Expires in 2:00')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(3000));
    expect(screen.getByText('Expires in 1:57')).toBeInTheDocument();
  });

  it('updates the screen-reader timer only every 30 seconds', () => {
    render(<Countdown expiresAt="2026-01-01T00:05:00Z" />);
    const timer = screen.getByRole('timer');
    expect(timer).toHaveTextContent('About 5 minutes left');
    act(() => vi.advanceTimersByTime(10_000));
    expect(timer).toHaveTextContent('About 5 minutes left'); // unchanged within the 30s window
    act(() => vi.advanceTimersByTime(20_000 + 60_000));
    expect(timer).toHaveTextContent('About 4 minutes left');
  });

  it('says the server treats it as denied when time is up', () => {
    render(<Countdown expiresAt="2026-01-01T00:00:05Z" />);
    act(() => vi.advanceTimersByTime(31_000));
    expect(screen.getByText(/the server will treat this as denied/i)).toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent(/treats this authority as denied/i);
  });
});
