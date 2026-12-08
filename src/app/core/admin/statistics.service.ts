import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Statistics, StatisticsDays } from './statistics.models';

/** Platform analytics (Admin role). */
@Injectable({ providedIn: 'root' })
export class StatisticsService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl.replace(/\/$/, '')}/api/admin/statistics`;

  get(days: StatisticsDays): Promise<Statistics> {
    return firstValueFrom(this.http.get<Statistics>(this.url, { params: { days } }));
  }
}
