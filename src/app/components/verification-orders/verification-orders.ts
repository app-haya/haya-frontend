import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { VerificationOrdersService } from '../../services/verification-orders.service';
import { NotificationService } from '../../services/notification.service';
import { DashboardService } from '../../services/dashboard.service';
import { ThemeService } from '../../services/theme.service';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { formatImageUrl, isPdf } from '../../utils/image-helper';

@Component({
  selector: 'app-verification-orders',
  templateUrl: './verification-orders.html',
  styleUrls: ['./verification-orders.css'],
  standalone: true,
  imports: [CommonModule, FormsModule, TranslateModule]
})
export class VerificationOrders implements OnInit {
  orders: any[] = [];
  loading = false;
  activeTab: 'pending_review' | 'approved' | 'rejected' = 'pending_review';

  currentPage = 1;
  lastPage = 1;
  total = 0;
  perPage = 20;

  // Reject modal
  showRejectModal = false;
  rejectReason = '';
  rejectAttachment: File | null = null;
  rejectAttachmentName = '';
  currentRejectId: number | null = null;
  rejectLoading = false;
  attachmentError = '';

  // Detail modal
  showDetailModal = false;
  selectedOrder: any = null;

  // Approve loading state per order
  approvingId: number | null = null;

  // Document preview modal
  showDocumentPreview = false;
  previewUrl: string | null = null;
  safePreviewUrl: SafeResourceUrl | null = null;
  previewTitle = '';
  isPdf = false;

  constructor(
    private svc: VerificationOrdersService,
    private notification: NotificationService,
    private dashboardService: DashboardService,
    public themeService: ThemeService,
    private sanitizer: DomSanitizer
  ) {}

  ngOnInit(): void {
    const savedTab = sessionStorage.getItem('verify_orders_tab') as 'pending_review' | 'approved' | 'rejected';
    if (savedTab) {
      this.activeTab = savedTab;
    }
    this.loadOrders();
  }

  get isDarkMode(): boolean {
    return this.themeService.isDark();
  }



  loadOrders(page: number = 1): void {
    this.loading = true;
    this.orders = [];
    this.svc.getOrders(this.activeTab, page, this.perPage).subscribe({
      next: (res: any) => {
        const d = res.data;
        this.orders = d.data;
        this.currentPage = d.current_page;
        this.lastPage = d.last_page;
        this.total = d.total;
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.notification.error('Failed to load orders');
      }
    });
  }

  switchTab(tab: 'pending_review' | 'approved' | 'rejected'): void {
    if (this.activeTab === tab) return;
    this.activeTab = tab;
    sessionStorage.setItem('verify_orders_tab', tab);
    this.currentPage = 1;
    this.loadOrders(1);
  }

  prevPage(): void {
    if (this.currentPage > 1) this.loadOrders(this.currentPage - 1);
  }

  nextPage(): void {
    if (this.currentPage < this.lastPage) this.loadOrders(this.currentPage + 1);
  }

  getPageNumbers(): number[] {
    const pages: number[] = [];
    const start = Math.max(1, this.currentPage - 2);
    const end = Math.min(this.lastPage, this.currentPage + 2);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }

  approve(id: number): void {
    this.approvingId = id;
    this.svc.approveOrder(id).subscribe({
      next: () => {
        this.approvingId = null;
        this.notification.success('Order approved successfully!');
        this.loadOrders(this.currentPage);
        this.dashboardService.triggerRefresh();
      },
      error: (err: any) => {
        this.approvingId = null;
        const msg = err?.error?.message || 'Approval failed';
        this.notification.error(msg);
      }
    });
  }

  openRejectModal(id: number): void {
    this.currentRejectId = id;
    this.rejectReason = '';
    this.rejectAttachment = null;
    this.rejectAttachmentName = '';
    this.attachmentError = '';
    this.showRejectModal = true;
  }

  closeRejectModal(): void {
    this.showRejectModal = false;
    this.currentRejectId = null;
    this.rejectLoading = false;
  }

  onFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) return;
    const file = input.files[0];
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      this.attachmentError = 'Only JPG, PNG, WEBP, PDF files are allowed';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.attachmentError = 'File must be under 5MB';
      return;
    }
    this.attachmentError = '';
    this.rejectAttachment = file;
    this.rejectAttachmentName = file.name;
  }

  clearAttachment(): void {
    this.rejectAttachment = null;
    this.rejectAttachmentName = '';
    this.attachmentError = '';
  }

  submitReject(): void {
    if (this.currentRejectId === null || this.attachmentError) return;
    this.rejectLoading = true;
    this.svc.rejectOrder(
      this.currentRejectId,
      this.rejectReason || undefined,
      this.rejectAttachment || undefined
    ).subscribe({
      next: () => {
        this.rejectLoading = false;
        this.notification.success('Order rejected successfully!');
        this.closeRejectModal();
        this.loadOrders(this.currentPage);
        this.dashboardService.triggerRefresh();
      },
      error: (err: any) => {
        this.rejectLoading = false;
        const msg = err?.error?.message || 'Rejection failed';
        this.notification.error(msg);
      }
    });
  }

  openDetail(order: any): void {
    this.selectedOrder = order;
    this.showDetailModal = true;
  }

  closeDetail(): void {
    this.showDetailModal = false;
    this.selectedOrder = null;
  }

  getPlanLabel(plan: string): string {
    const labels: Record<string, string> = {
      '1month': '1 Month',
      '1year': '1 Year',
      '2years': '2 Years',
      '3years': '3 Years'
    };
    return labels[plan] || plan;
  }

  getStatusClass(status: string): string {
    const map: Record<string, string> = {
      pending_review: 'badge-pending',
      approved: 'badge-approved',
      rejected: 'badge-rejected'
    };
    return map[status] || '';
  }

  getStatusLabel(status: string): string {
    const map: Record<string, string> = {
      pending_review: 'Pending Review',
      approved: 'Approved',
      rejected: 'Rejected'
    };
    return map[status] || status;
  }

  formatImageUrl(url: string | null | undefined): string {
    return formatImageUrl(url);
  }

  previewDocument(url: string | null | undefined, title: string = 'Document'): void {
    if (!url) return;
    const formattedUrl = formatImageUrl(url);
    this.previewUrl = formattedUrl;
    this.previewTitle = title;
    this.isPdf = isPdf(formattedUrl);
    if (this.isPdf) {
      const pdfEmbedUrl = (formattedUrl.startsWith('http://localhost') || formattedUrl.startsWith('http://127.0.0.1') || formattedUrl.startsWith('blob:') || formattedUrl.startsWith('data:'))
        ? formattedUrl
        : `https://docs.google.com/viewer?url=${encodeURIComponent(formattedUrl)}&embedded=true`;
      this.safePreviewUrl = this.sanitizer.bypassSecurityTrustResourceUrl(pdfEmbedUrl);
    } else {
      this.safePreviewUrl = this.sanitizer.bypassSecurityTrustResourceUrl(formattedUrl);
    }
    this.showDocumentPreview = true;
  }

  closeDocumentPreview(): void {
    this.showDocumentPreview = false;
    this.previewUrl = null;
    this.safePreviewUrl = null;
    this.previewTitle = '';
    this.isPdf = false;
  }
}
