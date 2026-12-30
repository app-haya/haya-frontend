import { Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, BehaviorSubject } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class DashboardService {
  private apiUrl = environment.apiUrl;
  private refreshBadges$ = new BehaviorSubject<void>(undefined);

  constructor(private http: HttpClient) { }

  getAll(): Observable<any> {
    const headers = new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('admin_token')}` });
    return this.http.get(`${this.apiUrl}/dashcount`, { headers });
  }

  triggerRefresh(): void {
    this.refreshBadges$.next();
  }

  getRefreshObservable(): Observable<void> {
    return this.refreshBadges$.asObservable();
  }
}