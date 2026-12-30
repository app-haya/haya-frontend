import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration, ChartData } from 'chart.js';
import { AnalyticsService } from '../../services/analytics.service';

/**
 * Gateway fees: what customers paid online, what the gateway kept and the
 * effective percentage, by card type, payment method, payment type and period.
 */
@Component({
  selector: 'app-gateway-fees',
  standalone: true,
  imports: [CommonModule, FormsModule, BaseChartDirective],
  templateUrl: './gateway-fees.html',
  styleUrl: './gateway-fees.css',
})
export class GatewayFees implements OnInit {
  loading = false;
  error = '';
  data: any = null;
  from = '';
  to = '';
  group: 'day' | 'month' = 'month';

  presets = [
    { key: 'month', label: 'هذا الشهر' },
    { key: '30', label: 'آخر 30 يوم' },
    { key: 'year', label: 'هذي السنة' },
  ];
  activePreset = 'year';

  readonly brandLabels: Record<string, string> = {
    mada: 'مدى', visa: 'Visa', mastercard: 'Mastercard', amex: 'Amex', other: 'أخرى', unknown: 'غير معروف',
  };
  readonly methodLabels: Record<string, string> = { apple_pay: 'Apple Pay', card: 'بطاقة', unknown: 'غير محدد' };
  readonly typeLabels: Record<string, string> = { deal: 'صفقات', verification: 'توثيق', merchant_package: 'باقات التجار' };

  chartData: ChartData<'bar'> = { labels: [], datasets: [] };
  chartOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: 'bottom', labels: { font: { family: 'Cairo' } } } },
    scales: {
      x: { grid: { display: false }, ticks: { font: { family: 'Cairo' }, maxRotation: 0, autoSkip: true } },
      y: { beginAtZero: true, position: 'left', ticks: { font: { family: 'Cairo' } }, title: { display: true, text: 'المدفوع (ريال)' } },
      y1: { beginAtZero: true, position: 'right', grid: { drawOnChartArea: false }, ticks: { font: { family: 'Cairo' } }, title: { display: true, text: 'العمولة (ريال)' } },
    },
  };

  constructor(private analytics: AnalyticsService) {}

  ngOnInit(): void {
    this.applyPreset('year');
  }

  private iso(d: Date): string {
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
  }

  applyPreset(key: string): void {
    this.activePreset = key;
    const end = new Date();
    let start = new Date();
    if (key === 'month') {
      start = new Date(end.getFullYear(), end.getMonth(), 1);
      this.group = 'day';
    } else if (key === '30') {
      start.setDate(end.getDate() - 29);
      this.group = 'day';
    } else {
      start = new Date(end.getFullYear(), 0, 1);
      this.group = 'month';
    }
    this.from = this.iso(start);
    this.to = this.iso(end);
    this.load();
  }

  onRangeChange(): void {
    this.activePreset = '';
    if (this.from && this.to) this.load();
  }

  setGroup(g: 'day' | 'month'): void {
    if (this.group === g) return;
    this.group = g;
    this.load();
  }

  load(): void {
    this.loading = true;
    this.error = '';
    this.analytics.getGatewayFees(this.from, this.to, this.group).subscribe({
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
    const rows: any[] = this.data?.series ?? [];
    this.chartData = {
      labels: rows.map((r) => r.period),
      datasets: [
        { label: 'المدفوع أونلاين', data: rows.map((r) => r.amount), backgroundColor: 'rgba(124, 58, 237, 0.75)', borderRadius: 4, yAxisID: 'y' },
        { label: 'عمولة البوابة', data: rows.map((r) => r.fees), backgroundColor: '#f59e0b', borderRadius: 4, yAxisID: 'y1' },
      ],
    };
  }

  rows(map: Record<string, any> | undefined, labels: Record<string, string>): { key: string; label: string; v: any }[] {
    return Object.entries(map ?? {})
      .filter(([, v]) => v.count > 0)
      .sort((a, b) => b[1].amount - a[1].amount)
      .map(([key, v]) => ({ key, label: labels[key] ?? key, v }));
  }

  share(part: number, whole: number): number {
    return whole ? Math.round((part / whole) * 1000) / 10 : 0;
  }
}
