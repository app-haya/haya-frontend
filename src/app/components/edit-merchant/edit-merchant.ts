import { TranslateModule } from '@ngx-translate/core';
import { Component, OnInit } from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  Validators,
  ReactiveFormsModule,
} from '@angular/forms';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { MerchantService } from '../../services/merchant.service';
import { UsersService } from '../../services/users.service';
import { InterestsService } from '../../services/interests.service';
import { NotificationService } from '../../services/notification.service';
import { formatImageUrl, isPdf } from '../../utils/image-helper';

@Component({
  selector: 'app-edit-merchant',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, TranslateModule],
  templateUrl: './edit-merchant.html',
  styleUrls: ['./edit-merchant.css'],
})
export class EditMerchant implements OnInit {
  merchantForm!: FormGroup;
  merchantId!: number;
  countries: any[] = [];
  cities: any[] = [];
  interestsList: any[] = [];
  categoriesList: any[] = [];
  private pendingCityId: any = null;
  loading = false;
  oldStoreLogo: string | null = null;
  oldCommercialRegister: string | null = null;
  storeLogo: File | null = null;
  commercialRegister: File | null = null;
  logoName: string = '';
  registerName: string = '';

  storeLogoPreview: string | null = null;
  commercialRegisterPreview: string | null = null;

  constructor(
    private fb: FormBuilder,
    private merchantService: MerchantService,
    private usersService: UsersService,
    private interestsService: InterestsService,
    private notification: NotificationService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.merchantId = +this.route.snapshot.paramMap.get('id')!;
    this.initForm();
    this.loadCountries();
    this.loadInterests();
    this.loadCategories();
    this.loadMerchantData();
  }

  initForm() {
    this.merchantForm = this.fb.group({
      name: ['', Validators.required],
      owner_name: [''],
      id_num: [''],
      expiration_date: [''],
      email: ['', Validators.email],
      activity: [''],
      phone: [''],
      country_id: [''],
      city_id: [''],
      birth_date: [''],
      gender: ['1'],
      is_private: [0],
      sign_in_type: ['email'],
      is_active: ['1'],
      account_type: ['merchant'],
      interests: [[]],
      merchant_category_ids: [[]],
      Store_logo: [null],
      commercial_register: [null],
      // Approval status, as the API stores it.
      status: ['pending'],
      is_verified: [false],
    });
  }

  loadCountries() {
    this.usersService.getCountries('en').subscribe({
      next: (res) => (this.countries = res.data || []),
      error: () => this.notification.error('Failed to load countries'),
    });
  }

  onCountryChange(event: any) {
    const countryId = event.target.value;
    this.cities = [];
    if (countryId) {
      this.usersService.getCities(countryId, 'en').subscribe({
        next: (res) => {
          this.cities = res.data || [];
          // The merchant's city can only be selected once its options exist.
          if (this.pendingCityId) {
            this.merchantForm.get('city_id')?.setValue(String(this.pendingCityId), { emitEvent: false });
            this.pendingCityId = null;
          }
        },
        error: () => this.notification.error('Failed to load cities'),
      });
    }
  }

  loadInterests() {
    this.interestsService.getInterests('en').subscribe({
      next: (res) => {
        this.interestsList = res?.data?.data || res?.data || [];
      },
      error: () => this.notification.error('Failed to load interests'),
    });
  }

  loadMerchantData() {
    this.loading = true;
    this.merchantService.show(this.merchantId).subscribe({
      next: (res) => {
        this.loading = false;
        const merchant = res.data;
        if (!merchant) {
          this.notification.error('Merchant not found');
          return;
        }
        
        this.oldStoreLogo = merchant.image_url || merchant.Store_logo || merchant.store_logo || merchant.image || null;
        this.oldCommercialRegister = merchant.commercial_register_url || merchant.commercial_register || null;

        if (merchant.country_id) {
          this.pendingCityId = merchant.city_id ?? null;
          this.onCountryChange({ target: { value: merchant.country_id } });
        }

        // Everything the merchant gave in the app, so nothing is retyped.
        const ymd = (v: any) => (v ? String(v).substring(0, 10) : '');
        this.merchantForm.patchValue({
          name: merchant.name ?? '',
          owner_name: merchant.owner_name ?? '',
          id_num: merchant.id_num ?? '',
          email: merchant.email ?? '',
          activity: merchant.activity ?? '',
          phone: merchant.phone ?? '',
          country_id: merchant.country_id ? String(merchant.country_id) : '',
          city_id: merchant.city_id ? String(merchant.city_id) : '',
          birth_date: merchant.birth_date_ymd ?? ymd(merchant.birth_date),
          expiration_date: merchant.expiration_date_ymd ?? ymd(merchant.expiration_date),
          interests: merchant.interests?.map((i: any) => i.id) || [],
          merchant_category_ids: merchant.merchant_category_ids || merchant.merchant_categories?.map((c: any) => c.id) || [],
          account_type: merchant.type || merchant.account_type || 'merchant',
          status: ['pending', 'approved', 'rejected'].includes(merchant.status) ? merchant.status : 'pending',
          is_verified: String(merchant.is_verified) === '1' || merchant.is_verified === true,
        });
        this.merchantForm.markAsPristine();
      },
      error: () => {
        this.loading = false;
        this.notification.error('Failed to load merchant data');
      },
    });
  }

  loadCategories() {
    this.merchantService.getCategories('ar').subscribe({
      next: (res) => (this.categoriesList = res?.data || []),
      error: () => (this.categoriesList = []),
    });
  }

  toggleCategory(categoryId: number) {
    const selected = [...(this.merchantForm.value.merchant_category_ids || [])];
    const index = selected.indexOf(categoryId);
    if (index >= 0) {
      selected.splice(index, 1);
    } else {
      selected.push(categoryId);
    }
    this.merchantForm.patchValue({ merchant_category_ids: selected });
    this.merchantForm.get('merchant_category_ids')?.markAsDirty();
  }

  toggleInterest(interestId: number) {
    const selected = [...(this.merchantForm.value.interests || [])];
    const index = selected.indexOf(interestId);
    if (index >= 0) {
      selected.splice(index, 1);
    } else {
      selected.push(interestId);
    }
    this.merchantForm.patchValue({ interests: selected });
    this.merchantForm.get('interests')?.markAsDirty();
  }

  formatImageUrl(url: string | null | undefined): string {
    return formatImageUrl(url);
  }

  isPdf(url: string | null | undefined): boolean {
    return isPdf(url);
  }

  onFileChange(event: any, type: 'Store_logo' | 'commercial_register') {
    const file = event.target.files[0];
    if (file) {
      if (type === 'Store_logo') {
        this.storeLogo = file;
        this.logoName = file.name;
        const reader = new FileReader();
        reader.onload = () => {
          this.storeLogoPreview = reader.result as string;
        };
        reader.readAsDataURL(file);
      }
      if (type === 'commercial_register') {
        this.commercialRegister = file;
        this.registerName = file.name;
        const reader = new FileReader();
        reader.onload = () => {
          this.commercialRegisterPreview = reader.result as string;
        };
        reader.readAsDataURL(file);
      }
    }
  }

  onSubmit() {
    if (this.loading) return;

    const controls = this.merchantForm.controls;
    if (controls['name'].dirty && !String(controls['name'].value || '').trim()) {
      this.notification.error('Merchant name is required');
      return;
    }

    // Only what the admin changed is sent; the API keeps everything else.
    const sendable = ['name', 'owner_name', 'id_num', 'expiration_date', 'email', 'activity', 'phone',
      'country_id', 'city_id', 'status', 'is_verified', 'interests', 'merchant_category_ids'];
    const formData = new FormData();
    formData.append('id', String(this.merchantId));

    let changed = 0;
    for (const key of sendable) {
      const control = controls[key];
      if (!control || !control.dirty) continue;
      const value = control.value;
      if (key === 'interests') {
        formData.append('interests', JSON.stringify(value || []));
      } else if (key === 'merchant_category_ids') {
        (value || []).forEach((id: any) => formData.append('merchant_category_ids[]', String(id)));
        if (!(value || []).length) continue;
      } else if (key === 'is_verified') {
        formData.append('is_verified', value ? '1' : '0');
      } else if (value !== null && value !== undefined && String(value).trim() !== '') {
        formData.append(key, String(value).trim());
      } else {
        continue;
      }
      changed++;
    }

    if (this.storeLogo) {
      formData.append('Store_logo', this.storeLogo);
      changed++;
    }
    if (this.commercialRegister) {
      formData.append('commercial_register', this.commercialRegister);
      changed++;
    }

    if (!changed) {
      this.notification.success('No changes to save');
      return;
    }

    this.loading = true;
    this.merchantService.update(formData).subscribe({
      next: (res) => {
        this.loading = false;
        if (res.errorcode === '0') {
          this.notification.success('Merchant updated successfully');
          this.router.navigate(['/admin/merchants']);
        } else {
          this.notification.error(res.message || 'Update failed');
        }
      },
      error: (err) => {
        this.loading = false;
        this.notification.error(
          err.error?.message || 'Failed to update merchant'
        );
      },
    });
  }
}