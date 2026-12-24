/**
 * Cameriq AI MCP Server — Permission-Enforced Read-Only Tool Adapter
 * Delegates all tool calls to the authenticated NestJS REST API so
 * every MCP request enforces identical 5-level RBAC & tenant isolation.
 */

export interface McpToolDefinition {
  name: string;
  description: string;
  readOnly: true;
}

export const MCP_TOOLS: McpToolDefinition[] = [
  { name: 'list_cameras', description: 'List authorized cameras in the organization', readOnly: true },
  { name: 'get_camera_status', description: 'Get stream and AI status for a camera', readOnly: true },
  { name: 'search_events', description: 'Search verified detection events', readOnly: true },
  { name: 'get_event_details', description: 'Get full event metadata and snapshots', readOnly: true },
  { name: 'get_vehicle_history', description: 'Get vehicle entry/exit history', readOnly: true },
  { name: 'get_daily_report', description: 'Generate daily operational report', readOnly: true },
  { name: 'get_camera_health', description: 'Get AI Camera Doctor health report', readOnly: true },
  { name: 'search_video_events', description: 'Natural-language search over authorized events', readOnly: true },
];

export class CameriqMcpAdapter {
  constructor(
    private readonly apiBaseUrl: string,
    private readonly bearerToken: string,
  ) {}

  async invokeTool(name: string, args: Record<string, string> = {}): Promise<unknown> {
    const headers = {
      Authorization: `Bearer ${this.bearerToken}`,
      'Content-Type': 'application/json',
    };

    const callGet = async (path: string) => {
      const res = await fetch(`${this.apiBaseUrl}${path}`, { headers });
      if (!res.ok) throw new Error(`MCP tool '${name}' failed with HTTP ${res.status}`);
      return res.json();
    };

    const callPost = async (path: string, body: Record<string, unknown>) => {
      const res = await fetch(`${this.apiBaseUrl}${path}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`MCP tool '${name}' failed with HTTP ${res.status}`);
      return res.json();
    };

    switch (name) {
      case 'list_cameras':
        return callGet('/cameras');
      case 'get_camera_status':
        return callGet(`/cameras/${args.cameraId}`);
      case 'search_events':
        return callGet(`/events?${new URLSearchParams(args).toString()}`);
      case 'get_event_details':
        return callGet(`/events/${args.eventId}`);
      case 'get_vehicle_history':
        return callGet(`/vehicles/movements?${new URLSearchParams(args).toString()}`);
      case 'get_daily_report':
        return callPost('/reports/generate', { reportType: 'DAILY', siteId: args.siteId });
      case 'get_camera_health':
        return callGet(`/cameras/${args.cameraId}`);
      case 'search_video_events':
        return callPost('/search/natural', { query: args.naturalQuery ?? '' });
      default:
        throw new Error(`Unknown MCP tool: ${name}`);
    }
  }
}
