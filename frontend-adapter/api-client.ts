const API_BASE = '/api';

class NyxApiClient {
  private token: string | null = null;

  constructor() {
    this.token = localStorage.getItem('nyx_token');
  }

  private async request(endpoint: string, options: RequestInit = {}) {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...options.headers as Record<string, string>,
    };
    if (this.token) headers['Authorization'] = `Bearer ${this.token}`;
    const response = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Request failed' }));
      throw new Error(error.error || `HTTP ${response.status}`);
    }
    return response.json();
  }

  async login(username: string, password: string) {
    const data = await this.request('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) });
    this.token = data.token;
    localStorage.setItem('nyx_token', data.token);
    return data;
  }

  async logout() {
    await this.request('/auth/logout', { method: 'POST' });
    this.token = null;
    localStorage.removeItem('nyx_token');
  }

  async getMe() { return this.request('/auth/me'); }
  async getUsers() { return this.request('/users'); }
  async getUser(id: string) { return this.request(`/users/${id}`); }
  async createUser(user: any) { return this.request('/users', { method: 'POST', body: JSON.stringify(user) }); }
  async updateUser(id: string, user: any) { return this.request(`/users/${id}`, { method: 'PUT', body: JSON.stringify(user) }); }
  async deleteUser(id: string) { return this.request(`/users/${id}`, { method: 'DELETE' }); }
  async getInbounds() { return this.request('/inbounds'); }
  async getInbound(id: string) { return this.request(`/inbounds/${id}`); }
  async createInbound(inbound: any) { return this.request('/inbounds', { method: 'POST', body: JSON.stringify(inbound) }); }
  async updateInbound(id: string, inbound: any) { return this.request(`/inbounds/${id}`, { method: 'PUT', body: JSON.stringify(inbound) }); }
  async deleteInbound(id: string) { return this.request(`/inbounds/${id}`, { method: 'DELETE' }); }
  async getNodes() { return this.request('/nodes'); }
  async getNode(id: string) { return this.request(`/nodes/${id}`); }
  async createNode(node: any) { return this.request('/nodes', { method: 'POST', body: JSON.stringify(node) }); }
  async updateNode(id: string, node: any) { return this.request(`/nodes/${id}`, { method: 'PUT', body: JSON.stringify(node) }); }
  async deleteNode(id: string) { return this.request(`/nodes/${id}`, { method: 'DELETE' }); }
  async getHealth() { return this.request('/health'); }
  async getDashboardStats() { return this.request('/dashboard/stats'); }
  async getSettings() { return this.request('/settings'); }
  async updateSetting(key: string, value: string) { return this.request(`/settings/${key}`, { method: 'PUT', body: JSON.stringify({ value }) }); }
  async generateKeypair() { return this.request('/xray/generate-keypair'); }
}

export const nyxApi = new NyxApiClient();
export default NyxApiClient;
