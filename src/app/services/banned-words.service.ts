import { Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class BannedWordsService {
  private apiUrl = environment.apiUrl;

  constructor(private http: HttpClient) { }

  // The backend now requires an admin for these (they were open to anyone).
  private headers(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${localStorage.getItem('admin_token')}` });
  }

  getAll(): Observable<any> {
    return this.http.get(`${this.apiUrl}/banned-words`, { headers: this.headers() });
  }

  add(word: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/banned-words`, { word }, { headers: this.headers() });
  }

  update(id: number, word: string): Observable<any> {
    return this.http.put(`${this.apiUrl}/banned-words/${id}`, { word }, { headers: this.headers() });
  }

  delete(id: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/banned-words/${id}`, { headers: this.headers() });
  }
}
