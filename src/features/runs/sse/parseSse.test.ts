import { SseParser } from './parseSse';

describe('SseParser', () => {
  it('parses a complete message', () => {
    const msgs = new SseParser().push('id: 7\nevent: run.progress\ndata: {"message":"hi"}\n\n');
    expect(msgs).toEqual([{ id: '7', event: 'run.progress', data: '{"message":"hi"}' }]);
  });

  it('handles messages split at arbitrary chunk boundaries', () => {
    const p = new SseParser();
    const text = 'id: 1\nevent: run.status\ndata: {"status":"running"}\n\n';
    const out = [...text].flatMap((ch) => p.push(ch));
    expect(out).toEqual([{ id: '1', event: 'run.status', data: '{"status":"running"}' }]);
  });

  it('handles CRLF, including a CRLF split across chunks', () => {
    const p = new SseParser();
    expect(p.push('event: a\r')).toEqual([]);
    expect(p.push('\ndata: x\r\n\r\n')).toEqual([{ id: null, event: 'a', data: 'x' }]);
  });

  it('joins multi-line data and ignores comments and unknown fields', () => {
    const msgs = new SseParser().push(': heartbeat\nretry: 5000\nevent: e\ndata: a\ndata: b\n\n');
    expect(msgs).toEqual([{ id: null, event: 'e', data: 'a\nb' }]);
  });

  it('keeps the last id for later messages and defaults the event name', () => {
    const p = new SseParser();
    p.push('id: 3\ndata: one\n\n');
    expect(p.push('data: two\n\n')).toEqual([{ id: '3', event: 'message', data: 'two' }]);
  });

  it('does not dispatch a message with no data', () => {
    expect(new SseParser().push('event: x\n\n')).toEqual([]);
  });
});
