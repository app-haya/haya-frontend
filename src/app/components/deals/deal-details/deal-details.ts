import { Component, OnInit, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { DealService } from '../../../services/deal.service';
import { NotificationService } from '../../../services/notification.service';
import { DashboardService } from '../../../services/dashboard.service';
import { formatImageUrl, isPdf } from '../../../utils/image-helper';

@Component({
  selector: 'app-deal-details',
  standalone: true,
  imports: [CommonModule, RouterModule, TranslateModule],
  templateUrl: './deal-details.html',
  styleUrls: ['./deal-details.css']
})
export class DealDetails implements OnInit {
  deal: any = null;
  orders: any[] = [];
  loading: boolean = true;
  loadingOrders: boolean = false;

  showInvoiceModal = false;
  safeInvoiceUrl: SafeResourceUrl | null = null;

  // Image & Document preview modal
  showImageModal = false;
  previewImageUrl = '';
  previewSafeUrl: SafeResourceUrl | null = null;
  isPreviewPdf = false;
  previewModalTitle = '';
  rotationAngle = 0;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private dealService: DealService,
    private notification: NotificationService,
    private sanitizer: DomSanitizer,
    public translate: TranslateService,
    private dashboardService: DashboardService
  ) {}

  ngOnInit(): void {
    const stateDeal = history.state.deal;
    if (stateDeal) {
      this.deal = stateDeal;
      this.loading = false;
      this.fetchOrders();
      if (!this.deal.user && this.deal.id) {
        this.fetchDealDetails(this.deal.id);
      }
    } else {
      const id = this.route.snapshot.paramMap.get('id');
      if (id) {
        this.fetchDealDetails(+id);
      }
    }
  }

  fetchDealDetails(id: number): void {
    this.dealService.getDealById(id).subscribe({
      next: (res: any) => {
        if (res.errorcode === '0' && res.data) {
          this.deal = res.data;
          this.loading = false;
          if (this.orders.length === 0) {
            this.fetchOrders();
          }
        }
      },
      error: () => {
        if (!this.deal) {
          this.notification.error('Deal data lost on refresh. Navigating back...');
          setTimeout(() => {
            window.history.back();
          }, 2000);
        }
      }
    });
  }

  fetchOrders() {
    if (!this.deal || !this.deal.id) return;
    this.loadingOrders = true;
    this.dealService.getDealOrders(this.deal.id).subscribe({
      next: (response) => {
        if (response.errorcode === "0") {
          this.orders = response.data.data;
          if ((!this.deal.user || !this.deal.user.name) && this.orders?.length > 0 && this.orders[0]?.deal?.user) {
            this.deal.user = this.orders[0].deal.user;
          }
        }
        // Fallback: If neither this.deal.user nor order.deal.user is present yet,
        // search for orders with this deal title from getAllDealOrders (which has deal.user eager loaded)
        if ((!this.deal.user || !this.deal.user.name) && (!this.orders[0]?.deal?.user)) {
          this.dealService.getAllDealOrders(1, '', this.deal.title || '').subscribe({
            next: (allRes: any) => {
              const matchedOrder = allRes.data?.data?.find((o: any) => o.deal_id === this.deal.id && o.deal?.user);
              if (matchedOrder?.deal?.user) {
                this.deal.user = matchedOrder.deal.user;
                this.orders.forEach(o => {
                  if (!o.deal) o.deal = {};
                  if (!o.deal.user) o.deal.user = matchedOrder.deal.user;
                });
              }
            }
          });
        }
        this.loadingOrders = false;
      },
      error: () => {
        this.loadingOrders = false;
      }
    });
  }

  approve() {
    this.dealService.approveDeal(this.deal.id).subscribe({
      next: () => {
        this.notification.success('Deal approved successfully');
        this.deal.status = 'approved';
        this.dashboardService.triggerRefresh();
        setTimeout(() => this.router.navigate(['/admin/deals']), 1500);
      }
    });
  }

  reject() {
    const reason = prompt('Please enter the reason for rejection:');
    if (reason && reason.trim()) {
      this.dealService.rejectDeal(this.deal.id, reason).subscribe({
        next: () => {
          this.notification.success('Deal rejected successfully');
          this.deal.status = 'rejected';
          this.dashboardService.triggerRefresh();
          setTimeout(() => this.router.navigate(['/admin/deals']), 1500);
        }
      });
    }
  }

  formatImageUrl(url: string): string {
    return formatImageUrl(url);
  }

  isPdf(url: string): boolean {
    return isPdf(url);
  }

  getSafeUrl(url: string): SafeResourceUrl {
    const formattedUrl = this.formatImageUrl(url);
    const pdfEmbedUrl = (formattedUrl.startsWith('http://localhost') || formattedUrl.startsWith('http://127.0.0.1') || formattedUrl.startsWith('blob:') || formattedUrl.startsWith('data:'))
      ? formattedUrl
      : `https://docs.google.com/viewer?url=${encodeURIComponent(formattedUrl)}&embedded=true`;
    return this.sanitizer.bypassSecurityTrustResourceUrl(pdfEmbedUrl);
  }

  getLocalizedName(obj: any): string {
    if (!obj) return '—';
    const currentLang = this.translate.currentLang || 'ar';
    return currentLang === 'ar' ? (obj.name_ar || obj.name_en || '—') : (obj.name_en || obj.name_ar || '—');
  }

  openImageModal(url: string, title: string = '', event?: Event): void {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    if (!url) return;
    const formattedUrl = this.formatImageUrl(url);
    this.previewImageUrl = formattedUrl;
    this.isPreviewPdf = this.isPdf(formattedUrl);
    if (this.isPreviewPdf) {
      const pdfEmbedUrl = (formattedUrl.startsWith('http://localhost') || formattedUrl.startsWith('http://127.0.0.1') || formattedUrl.startsWith('blob:') || formattedUrl.startsWith('data:'))
        ? formattedUrl
        : `https://docs.google.com/viewer?url=${encodeURIComponent(formattedUrl)}&embedded=true`;
      this.previewSafeUrl = this.sanitizer.bypassSecurityTrustResourceUrl(pdfEmbedUrl);
    } else {
      this.previewSafeUrl = null;
    }
    this.previewModalTitle = title ? (this.translate.instant(title) || title) : '';
    this.rotationAngle = 0;
    this.showImageModal = true;
  }

  openDealImageModal(imgItem: any, index: number): void {
    const url = this.getImageUrl(imgItem);
    const label = this.translate.instant('Deal Image') || 'Deal Image';
    this.openImageModal(url, `${label} #${index + 1}`);
  }

  rotateImage(): void {
    this.rotationAngle = (this.rotationAngle + 90) % 360;
  }

  closeImageModal(): void {
    this.showImageModal = false;
    this.previewImageUrl = '';
    this.previewSafeUrl = null;
    this.isPreviewPdf = false;
    this.previewModalTitle = '';
    this.rotationAngle = 0;
  }

  openInvoiceModal(url: string): void {
    this.openImageModal(url, 'Invoice Document');
  }

  closeInvoiceModal(): void {
    this.closeImageModal();
  }

  getImageUrl(item: any): string {
    if (!item) return '';
    if (typeof item === 'string') return item;
    return item.image || item.url || item.path || '';
  }

  getDealImage(order?: any): string {
    if (order?.deal?.images && order.deal.images.length > 0) {
      return this.getImageUrl(order.deal.images[0]);
    }
    if (order?.deal?.image) {
      return order.deal.image;
    }
    if (this.deal?.images && this.deal.images.length > 0) {
      return this.getImageUrl(this.deal.images[0]);
    }
    if (this.deal?.image) {
      return this.deal.image;
    }
    return '';
  }

  getDealDescription(order?: any): string {
    return order?.deal?.description || this.deal?.description || '';
  }

  getSeller(order?: any): any {
    return order?.deal?.user || this.deal?.user || null;
  }

  isCommercial(): boolean {
    return this.deal?.seller_type === 'business' || this.deal?.is_business == 1;
  }

  getTaxRate(): number {
    return this.isCommercial() ? 15 : 0;
  }

  getTaxAmount(): number {
    const total = Number(this.deal?.total_price) || 0;
    return (total * this.getTaxRate()) / 100;
  }

  getCommissionRate(): number {
    return 2.5;
  }

  getCommissionAmount(): number {
    const total = Number(this.deal?.total_price) || 0;
    return total * 0.025;
  }

  getSellerNetAmount(): number {
    const total = Number(this.deal?.total_price) || 0;
    return Math.max(0, total - this.getTaxAmount() - this.getCommissionAmount());
  }

  isOrderCommercial(order: any): boolean {
    const type = order?.deal?.seller_type || this.deal?.seller_type;
    return type === 'business';
  }

  getOrderTaxRate(order: any): number {
    return this.isOrderCommercial(order) ? 15 : 0;
  }

  getOrderTaxAmount(order: any): number {
    const price = Number(order?.total_price) || 0;
    return (price * this.getOrderTaxRate(order)) / 100;
  }

  getOrderCommissionAmount(order: any): number {
    const price = Number(order?.total_price) || 0;
    return price * 0.025;
  }

  getOrderSellerNetAmount(order: any): number {
    const price = Number(order?.total_price) || 0;
    return Math.max(0, price - this.getOrderTaxAmount(order) - this.getOrderCommissionAmount(order));
  }

  @HostListener('window:keydown.escape')
  onEscapePress(): void {
    if (this.showImageModal) {
      this.closeImageModal();
    }
  }
}