import { apiRequest } from './api';

describe('admin API request', () => {
  const fetchMock = jest.fn();
  const originalFetch = global.fetch;

  beforeEach(() => {
    global.fetch = fetchMock;
    fetchMock.mockReset().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ok: true }),
    } as Response);
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  it('lets the browser set the multipart boundary for a photo upload', async () => {
    const form = new FormData();
    form.set('caption', 'Field photo');

    await apiRequest('/animals/animal-id/photos', {
      method: 'POST',
      body: form,
    });

    const [, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(new Headers(options.headers).has('Content-Type')).toBe(false);
    expect(options.credentials).toBe('include');
  });

  it('sets JSON content type for regular requests', async () => {
    await apiRequest('/animals', {
      method: 'POST',
      body: JSON.stringify({ earTag: 'J3-1' }),
    });

    const [, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(new Headers(options.headers).get('Content-Type')).toBe(
      'application/json',
    );
  });
});
