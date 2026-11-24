import {
  buildUpstreamHeaders,
  copyResponseHeaders,
} from './upstream-headers.js';

const CLIENT_IP = '203.0.113.9';

describe('buildUpstreamHeaders', () => {
  it('keeps end-to-end headers', () => {
    const headers = buildUpstreamHeaders(
      { authorization: 'Bearer t', 'content-type': 'application/json' },
      CLIENT_IP,
    );

    expect(headers.get('authorization')).toBe('Bearer t');
    expect(headers.get('content-type')).toBe('application/json');
  });

  it('forwards the client content-length so the upstream can read a multipart upload', () => {
    const headers = buildUpstreamHeaders(
      { 'content-type': 'multipart/form-data; boundary=x', 'content-length': '2048' },
      CLIENT_IP,
    );

    expect(headers.get('content-length')).toBe('2048');
  });

  it('keeps a chunked request chunked: no content-length is sent with transfer-encoding', () => {
    const headers = buildUpstreamHeaders(
      { 'transfer-encoding': 'chunked', 'content-length': '12' },
      CLIENT_IP,
    );

    expect(headers.has('content-length')).toBe(false);
    expect(headers.has('transfer-encoding')).toBe(false);
  });

  it('drops hop-by-hop headers and the original host', () => {
    const headers = buildUpstreamHeaders(
      {
        connection: 'keep-alive',
        host: 'gateway.test',
        'transfer-encoding': 'chunked',
        'content-length': '12',
      },
      CLIENT_IP,
    );

    for (const name of [
      'connection',
      'host',
      'transfer-encoding',
      'content-length',
    ]) {
      expect(headers.has(name)).toBe(false);
    }
  });

  it('discards spoofed internal headers and sets X-Client-Ip itself', () => {
    const headers = buildUpstreamHeaders(
      {
        'x-account-id': 'attacker',
        'x-user-role': 'ROLE_ADMIN',
        'x-client-ip': '6.6.6.6',
      },
      CLIENT_IP,
    );

    expect(headers.has('x-account-id')).toBe(false);
    expect(headers.has('x-user-role')).toBe(false);
    expect(headers.get('x-client-ip')).toBe(CLIENT_IP);
  });

  it('injects the verified identity headers, overriding anything the client sent', () => {
    const headers = buildUpstreamHeaders(
      { 'x-account-id': 'attacker' },
      CLIENT_IP,
      { accountId: 'acc-1', role: 'ROLE_USER', jti: 'j' },
    );

    expect(headers.get('x-account-id')).toBe('acc-1');
    expect(headers.get('x-user-role')).toBe('ROLE_USER');
  });

  it('joins repeated header values', () => {
    expect(
      buildUpstreamHeaders({ 'set-cookie': ['a=1', 'b=2'] }, CLIENT_IP).get(
        'set-cookie',
      ),
    ).toBe('a=1, b=2');
  });
});

describe('copyResponseHeaders', () => {
  it('copies headers, keeps every set-cookie and drops encoding and length', () => {
    const upstream = new Headers({
      'content-type': 'application/json',
      'content-encoding': 'gzip',
      'content-length': '9',
    });
    upstream.append('set-cookie', 'a=1');
    upstream.append('set-cookie', 'b=2');
    const target = { setHeader: vi.fn() };

    copyResponseHeaders(upstream, target);

    expect(target.setHeader).toHaveBeenCalledWith(
      'content-type',
      'application/json',
    );
    expect(target.setHeader).toHaveBeenCalledWith('set-cookie', ['a=1', 'b=2']);
    expect(target.setHeader).not.toHaveBeenCalledWith(
      'content-encoding',
      expect.anything(),
    );
    expect(target.setHeader).not.toHaveBeenCalledWith(
      'content-length',
      expect.anything(),
    );
  });
});
