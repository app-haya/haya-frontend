import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/** Admin dashboards: active users and gateway fees (read-only). */
@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private apiUrl = environment.apiUrl + '/admin/dashboard';

  constructor(private http: HttpClient) {}

  private getHeaders(): HttpHeaders {
    const token = localStorage.getItem('admin_token');
    return new HttpHeaders({ Authorization: `Bearer ${token}`, Accept: 'application/json' });
  }

  private range(from?: string, to?: string, extra: Record<string, string> = {}): HttpParams {
    let params = new HttpParams();
    if (from) params = params.set('from', from);
    if (to) params = params.set('to', to);
    for (const [k, v] of Object.entries(extra)) params = params.set(k, v);
    return params;
  }

  getActiveUsers(from?: string, to?: string): Observable<any> {
    return this.http.get(`${this.apiUrl}/active-users`, { headers: this.getHeaders(), params: this.range(from, to) });
  }

  getGatewayFees(from?: string, to?: string, group: 'day' | 'month' = 'day'): Observable<any> {
    return this.http.get(`${this.apiUrl}/gateway-fees`, { headers: this.getHeaders(), params: this.range(from, to, { group }) });
  }
}
