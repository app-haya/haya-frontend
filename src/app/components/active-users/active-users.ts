import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration, ChartData } from 'chart.js';
import { AnalyticsService } from '../../services/analytics.service';

/**
 * Active users: a user is active on a Riyadh day they opened the app.
 * Days before live tracking are estimated from activity and shown lighter.
 */
@Component({
  selector: 'app-active-users',
  standalone: true,
  imports: [CommonModule, FormsModule, BaseChartDirective],
  templateUrl: './active-users.html',
  styleUrl: './active-users.css',
})
export class ActiveUsers implements OnInit {
  loading = false;
  error = '';
  data: any = null;
  from = '';
  to = '';

  presets = [
    { days: 7, label: '7 أيام' },
    { days: 30, label: '30 يوم' },
    { days: 90, label: '90 يوم' },
  ];
  activePreset = 30;

  chartData: ChartData<'bar'> = { labels: [], datasets: [] };
  chartOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom', labels: { font: { family: 'Cairo' } } },
      tooltip: {
        callbacks: {
          footer: (items) => {
            const day = this.data?.daily?.[items[0]?.dataIndex ?? -1];
            return day?.estimated ? 'تقدير من النشاط (قبل بدء العدّ)' : '';
          },
        },
      },
    },
    scales: {
      x: { stacked: true, grid: { display: false }, ticks: { font: { family: 'Cairo' }, maxRotation: 0, autoSkip: true } },
      y: { stacked: true, beginAtZero: true, ticks: { precision: 0, font: { family: 'Cairo' } } },
    },
  };

  constructor(private analytics: AnalyticsService) {}

  ngOnInit(): void {
    this.applyPreset(30);
  }

  private iso(d: Date): string {
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
  }

  applyPreset(days: number): void {
    this.activePreset = days;
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - (days - 1));
    this.from = this.iso(start);
    this.to = this.iso(end);
    this.load();
  }

  onRangeChange(): void {
    this.activePreset = 0;
    if (this.from && this.to) this.load();
  }

  load(): void {
    this.loading = true;
    this.error = '';
    this.analytics.getActiveUsers(this.from, this.to).subscribe({
      next: (res: any) => {
        this.data = res?.data ?? null;
        this.buildChart();
        this.loading = false;
      },
      error: (err) => {
        this.error = err?.error?.message || 'تعذر تحميل البيانات';
        this.loading = false;
      },
    });
  }

  private buildChart(): void {
    const days: any[] = this.data?.daily ?? [];
    const alpha = (est: boolean, solid: string, faded: string) => (est ? faded : solid);
    this.chartData = {
      labels: days.map((d) => d.date.slice(5).replace('-', '/')),
      datasets: [
        {
          label: 'مستخدمين رجعوا',
          data: days.map((d) => d.returning),
          backgroundColor: days.map((d) => alpha(d.estimated, '#7c3aed', 'rgba(124, 58, 237, 0.35)')),
          borderRadius: 4,
        },
        {
          label: 'مستخدمين جدد',
          data: days.map((d) => d.new_users),
          backgroundColor: days.map((d) => alpha(d.estimated, '#10b981', 'rgba(16, 185, 129, 0.35)')),
          borderRadius: 4,
        },
      ],
    };
  }

  get hasEstimated(): boolean {
    return (this.data?.daily ?? []).some((d: any) => d.estimated);
  }

  get peakDay(): any {
    const days: any[] = this.data?.daily ?? [];
    return days.reduce((best, d) => (!best || d.active > best.active ? d : best), null);
  }

  get averagePerDay(): number {
    const days: any[] = this.data?.daily ?? [];
    return days.length ? Math.round(days.reduce((s, d) => s + d.active, 0) / days.length) : 0;
  }

  share(part: number, whole: number): number {
    return whole ? Math.round((part / whole) * 1000) / 10 : 0;
  }

  get dailyDesc(): any[] {
    return [...(this.data?.daily ?? [])].reverse();
  }
}
