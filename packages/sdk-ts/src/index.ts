export interface CameriqClientOptions {
  baseUrl: string;
  token: string;
}

export class CameriqClient {
  constructor(private readonly options: CameriqClientOptions) {}

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await fetch(`${this.options.baseUrl.replace(/\/$/, '')}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.options.token}`,
        ...(init.headers ?? {}),
      },
    });
    if (!res.ok) {
      throw new Error(`Cameriq API Error ${res.status}: ${await res.text()}`);
    }
    return res.json() as Promise<T>;
  }

  listCameras() {
    return this.request<Array<Record<string, unknown>>>('/cameras');
  }

  listEvents(params?: { severity?: string; status?: string; cameraId?: string }) {
    const qs = new URLSearchParams(
      Object.entries(params ?? {}).filter(([, v]) => Boolean(v)) as Array<[string, string]>,
    ).toString();
    return this.request<Array<Record<string, unknown>>>(`/events${qs ? `?${qs}` : ''}`);
  }

  getVehicleAnalytics() {
    return this.request<Record<string, unknown>>('/vehicles/analytics');
  }

  askAssistant(message: string) {
    return this.request<Record<string, unknown>>('/assistant/chat', {
      method: 'POST',
      body: JSON.stringify({ message }),
    });
  }
}
