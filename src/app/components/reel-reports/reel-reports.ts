import { Component, OnInit } from '@angular/core';
import { CommonModule, NgFor, NgIf, NgClass, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { ReelReportsService } from '../../services/reel-reports.service';

@Component({
  selector: 'app-reel-reports',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    TranslateModule,
    NgFor,
    NgIf,
    NgClass,
    DatePipe
  ],
  templateUrl: './reel-reports.html',
  styleUrls: ['../post-reports/post-reports.css']
})
export class ReelReports implements OnInit {
  reports: any[] = [];
  filteredReports: any[] = [];
  loading: boolean = false;
  activeTab: 'pending' | 'reviewed' | 'resolved' = 'pending';

  currentPage: number = 1;
  lastPage: number = 1;
  perPage: number = 20;
  total: number = 0;

  searchTerm: string = '';
  actionLoadingId: number | null = null;

  // Modal States
  showHideModal: boolean = false;
  showDeleteModal: boolean = false;
  showDetailModal: boolean = false;
  showContentModal: boolean = false;
  contentModalTitle: string = '';
  contentModalIcon: string = 'bi-file-earmark-text';
  contentModalType: 'reel' | 'reason' = 'reel';
  copySuccess: boolean = false;
  selectedItem: any = null;
  actionReason: string = '';
  modalLoading: boolean = false;

  // Notification Toast
  toastMessage: string = '';
  toastType: 'success' | 'danger' = 'success';
  toastTimeout: any = null;

  constructor(
    private reelReportsService: ReelReportsService,
    public translate: TranslateService
  ) {}

  ngOnInit(): void {
    this.loadReports(1);
  }

  switchTab(tab: 'pending' | 'reviewed' | 'resolved'): void {
    if (this.activeTab === tab) return;
    this.activeTab = tab;
    this.currentPage = 1;
    this.loadReports(1);
  }

  loadReports(page: number = 1): void {
    this.loading = true;
    this.currentPage = page;

    this.reelReportsService.getReelReports(this.activeTab, page, this.perPage).subscribe({
      next: (res: any) => {
        this.loading = false;
        if (res && (res.errorcode === '0' || res.errorcode === 0 || res.status === 200 || res.status === '200') && res.data) {
          const paginatedData = res.data;
          this.reports = Array.isArray(paginatedData.data) ? paginatedData.data : (Array.isArray(paginatedData) ? paginatedData : []);
          this.currentPage = paginatedData.current_page || page;
          this.lastPage = paginatedData.last_page || 1;
          this.total = paginatedData.total !== undefined ? paginatedData.total : this.reports.length;
          this.applySearch();
        } else {
          this.reports = [];
          this.filteredReports = [];
          this.total = 0;
        }
      },
      error: (err) => {
        this.loading = false;
        this.reports = [];
        this.filteredReports = [];
        this.total = 0;
        console.error('Error fetching reel reports:', err);
      }
    });
  }

  applySearch(): void {
    if (!this.searchTerm || !this.searchTerm.trim()) {
      this.filteredReports = [...this.reports];
      return;
    }

    const term = this.searchTerm.trim().toLowerCase();
    this.filteredReports = this.reports.filter((item) => {
      const reelText = (item.reel?.content || item.content || '').toLowerCase();
      const ownerName = (item.reel?.user?.name || item.reel?.owner || item.user?.name || '').toLowerCase();
      const reporterName = (item.user?.name || '').toLowerCase();
      const reasons = (item.reports || []).map((r: any) => r.reason || '').join(' ').toLowerCase();

      return (
        reelText.includes(term) ||
        ownerName.includes(term) ||
        reporterName.includes(term) ||
        reasons.includes(term)
      );
    });
  }

  getPageNumbers(): number[] {
    const pages: number[] = [];
    for (let i = 1; i <= this.lastPage; i++) {
      pages.push(i);
    }
    return pages;
  }

  prevPage(): void {
    if (this.currentPage > 1) {
      this.loadReports(this.currentPage - 1);
    }
  }

  nextPage(): void {
    if (this.currentPage < this.lastPage) {
      this.loadReports(this.currentPage + 1);
    }
  }

  // --- MARK AS REVIEWED ---
  markAsReviewed(item: any): void {
    if (!item) return;
    const reelId = item.reel?.id || item.reel_id || item.id;
    this.actionLoadingId = reelId;

    this.reelReportsService.markAsReviewed(reelId).subscribe({
      next: (res) => {
        this.actionLoadingId = null;
        this.showToast(this.translate.instant('Marked as reviewed successfully'), 'success');
        this.loadReports(this.currentPage);
      },
      error: (err) => {
        this.actionLoadingId = null;
        console.error('Error marking report as reviewed:', err);
        const errObj = err.error;
        const msg = errObj?.message || this.translate.instant('Failed to mark as reviewed');
        this.showToast(msg, 'danger');
      }
    });
  }

  // --- HIDE REEL MODAL ---
  openHideModal(item: any): void {
    this.selectedItem = item;
    this.actionReason = '';
    this.showHideModal = true;
  }

  closeHideModal(): void {
    this.showHideModal = false;
    this.selectedItem = null;
    this.actionReason = '';
    this.modalLoading = false;
  }

  submitHide(): void {
    if (!this.selectedItem) return;
    const reelId = this.selectedItem.reel?.id || this.selectedItem.reel_id || this.selectedItem.id;
    this.modalLoading = true;

    this.reelReportsService.hideReel(reelId, this.actionReason).subscribe({
      next: (res) => {
        this.modalLoading = false;
        this.closeHideModal();
        this.showToast(this.translate.instant('Reel hidden successfully'), 'success');
        this.loadReports(this.currentPage);
      },
      error: (err) => {
        this.modalLoading = false;
        console.error('Error hiding reel:', err);
        const errObj = err.error;
        const msg = errObj?.message || this.translate.instant('Failed to hide reel');
        this.showToast(msg, 'danger');
      }
    });
  }

  // --- DELETE REEL MODAL ---
  openDeleteModal(item: any): void {
    this.selectedItem = item;
    this.actionReason = '';
    this.showDeleteModal = true;
  }

  closeDeleteModal(): void {
    this.showDeleteModal = false;
    this.selectedItem = null;
    this.actionReason = '';
    this.modalLoading = false;
  }

  submitDelete(): void {
    if (!this.selectedItem) return;
    const reelId = this.selectedItem.reel?.id || this.selectedItem.reel_id || this.selectedItem.id;
    this.modalLoading = true;

    this.reelReportsService.deleteReel(reelId, this.actionReason).subscribe({
      next: (res) => {
        this.modalLoading = false;
        this.closeDeleteModal();
        this.showToast(this.translate.instant('Reel deleted successfully'), 'success');
        this.loadReports(this.currentPage);
      },
      error: (err) => {
        this.modalLoading = false;
        console.error('Error deleting reel:', err);
        const errObj = err.error;
        const msg = errObj?.message || this.translate.instant('Failed to delete reel');
        this.showToast(msg, 'danger');
      }
    });
  }

  // --- CONTENT PREVIEW MODAL ---
  openContentModal(type: 'reel' | 'reason', item: any): void {
    this.selectedItem = item;
    this.contentModalType = type;
    this.copySuccess = false;
    if (type === 'reel') {
      this.contentModalTitle = this.translate.instant('Full Reel Content');
      this.contentModalIcon = 'bi-camera-reels-fill';
    } else {
      this.contentModalTitle = this.translate.instant('Report Reasons Details');
      this.contentModalIcon = 'bi-flag-fill';
    }
    this.showContentModal = true;
  }

  closeContentModal(): void {
    this.showContentModal = false;
    this.copySuccess = false;
  }

  copyText(text: string): void {
    if (!text) return;
    navigator.clipboard.writeText(text).then(() => {
      this.copySuccess = true;
      setTimeout(() => { this.copySuccess = false; }, 2000);
    });
  }

  viewFullDetailsFromContent(): void {
    const item = this.selectedItem;
    this.closeContentModal();
    if (item) {
      this.openDetail(item);
    }
  }

  // --- DETAILS MODAL ---
  openDetail(item: any): void {
    this.selectedItem = item;
    this.showDetailModal = true;
  }

  closeDetail(): void {
    this.showDetailModal = false;
    this.selectedItem = null;
  }

  // --- REEL MEDIA ---
  thumbOf(item: any): string | null {
    const first = (item?.reel?.media || [])[0];
    return first ? (first.thumb_url || (first.type === 'image' ? first.url : null)) : null;
  }

  /** Something the browser can open: the MP4 when there is one, else the HLS playlist (Safari plays it). */
  videoLinkOf(item: any): string | null {
    const video = (item?.reel?.media || []).find((m: any) => m.type === 'video');
    return video ? (video.url || video.hls_url || null) : null;
  }

  // --- TOAST NOTIFICATIONS ---
  showToast(message: string, type: 'success' | 'danger' = 'success'): void {
    this.toastMessage = message;
    this.toastType = type;
    if (this.toastTimeout) clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => {
      this.toastMessage = '';
    }, 4000);
  }
}
