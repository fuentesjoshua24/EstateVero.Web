import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { API } from '../../../../testing/test-users';
import { adminCategories } from '../../../../testing/moderation-fixtures';
import { AdminCatalog } from './admin-catalog';

describe('AdminCatalog', () => {
  let fixture: ComponentFixture<AdminCatalog>;
  let http: HttpTestingController;
  let el: HTMLElement;

  const settle = async () => {
    for (let i = 0; i < 2; i++) {
      await fixture.whenStable();
      fixture.detectChanges();
    }
  };
  const button = (text: string) => [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === text);
  const type = (selector: string, value: string) => {
    const input = el.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminCatalog);
    el = fixture.nativeElement;
    fixture.detectChanges();
    http.expectOne(`${API}/admin/categories`).flush(adminCategories);
    http.expectOne(`${API}/admin/amenities`).flush([{ id: 'am-pool', name: 'Swimming pool', sortOrder: 10, isActive: true, listingCount: 3 }]);
    await settle();
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  it('lists categories with their required specifications and offers delete only when unused', () => {
    const rows = el.querySelectorAll('tbody tr');
    expect(rows[0].textContent).toContain('bedrooms, bathrooms, floor area, lot area');
    expect(rows[0].querySelector('[aria-label="Delete House & Lot"]')).toBeNull();
    expect(rows[1].textContent).toContain('Inactive');
    expect(rows[1].querySelector('[aria-label="Delete Farm Lot"]')).not.toBeNull();
  });

  it('adds a category with a generated slug and the chosen requirements', async () => {
    button('Add category')!.click();
    fixture.detectChanges();
    type('#category-name', '  Beach Lot ');
    const lot = [...el.querySelectorAll<HTMLInputElement>('.checks input')][3];
    lot.click();
    el.querySelector<HTMLFormElement>('form.editor')!.dispatchEvent(new Event('submit'));
    const request = http.expectOne(`${API}/admin/categories`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      name: 'Beach Lot', slug: null, sortOrder: 90, isActive: true,
      requiresBedrooms: false, requiresBathrooms: false, requiresFloorArea: false, requiresLotArea: true,
    });
    request.flush({ ...adminCategories[1], id: 'cat-beach', name: 'Beach Lot', slug: 'beach-lot', sortOrder: 90, isActive: true });
    await settle();
    expect(el.querySelector('[role="status"]')?.textContent).toContain('Saved "Beach Lot".');
    expect(el.querySelectorAll('tbody tr')[2].textContent).toContain('beach-lot');
  });

  it('refuses a malformed slug before calling the API', () => {
    button('Add category')!.click();
    fixture.detectChanges();
    type('#category-name', 'Beach Lot');
    type('#category-slug', 'Beach Lot!');
    fixture.detectChanges();
    el.querySelector<HTMLFormElement>('form.editor')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    http.expectNone(`${API}/admin/categories`);
    expect(el.querySelector('.field-error')?.textContent).toContain('single dashes');
  });

  it('edits an amenity and shows conflicts from the API', async () => {
    el.querySelector<HTMLButtonElement>('[aria-label="Edit Swimming pool"]')!.click();
    fixture.detectChanges();
    expect(el.querySelector<HTMLInputElement>('#amenity-name')!.value).toBe('Swimming pool');
    el.querySelector<HTMLInputElement>('#amenity-active')!.click();
    el.querySelector<HTMLFormElement>('form.editor')!.dispatchEvent(new Event('submit'));
    const request = http.expectOne(`${API}/admin/amenities/am-pool`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ name: 'Swimming pool', sortOrder: 10, isActive: false });
    request.flush({ title: 'An amenity named "Swimming pool" already exists.' }, { status: 409, statusText: 'Conflict' });
    await settle();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('already exists');
  });

  it('deletes an unused category after confirmation', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    el.querySelector<HTMLButtonElement>('[aria-label="Delete Farm Lot"]')!.click();
    http.expectOne(`${API}/admin/categories/cat-farm`).flush(null, { status: 204, statusText: 'No Content' });
    await settle();
    expect(el.textContent).not.toContain('farm-lot');
    expect(el.querySelector('[role="status"]')?.textContent).toContain('Deleted "Farm Lot".');
  });
});
