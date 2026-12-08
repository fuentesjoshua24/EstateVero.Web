import { ComponentFixture, TestBed } from '@angular/core/testing';
import { stubMapSize } from '../../../testing/public-listing-fixtures';
import { LocationMap, MapPoint } from './location-map';

describe('LocationMap', () => {
  let fixture: ComponentFixture<LocationMap>;
  let el: HTMLElement;
  let restore: () => void;
  const place: MapPoint = { latitude: 14.6442, longitude: 121.0627 };

  const create = async (inputs: Record<string, unknown>) => {
    fixture = TestBed.createComponent(LocationMap);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    el = fixture.nativeElement;
    fixture.detectChanges();
    await vi.waitFor(() => expect(el.querySelector('.leaflet-pane')).not.toBeNull());
    await fixture.whenStable();
  };

  beforeEach(() => (restore = stubMapSize()));
  afterEach(() => {
    fixture.destroy();
    restore();
  });

  it('marks an exact place with a pin and a hidden address with an area', async () => {
    await create({ point: place });
    expect(el.querySelector('.map-place')).not.toBeNull();
    fixture.componentRef.setInput('approximate', true);
    await fixture.whenStable();
    expect(el.querySelector('.map-place')).toBeNull();
    expect(el.querySelector('.map-area')).not.toBeNull();
    expect(el.textContent).toContain('OpenStreetMap');
  });

  it('reports the clicked place only when the seller may choose it', async () => {
    await create({ point: null, pickable: true });
    const picked: MapPoint[] = [];
    fixture.componentInstance.picked.subscribe((p) => picked.push(p));
    const click = () => el.querySelector('.map')!.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 400, clientY: 300 }));
    click();
    expect(picked.length).toBe(1);
    // The middle of the map is the middle of the country.
    expect(picked[0].latitude).toBeGreaterThan(12);
    expect(picked[0].latitude).toBeLessThan(14);
    expect(picked[0].longitude).toBeCloseTo(121.5, 0);
    fixture.componentRef.setInput('pickable', false);
    await fixture.whenStable();
    click();
    expect(picked.length).toBe(1);
  });

  it('zooms in step by step, so a second click can correct a coarse first one', async () => {
    await create({ point: null, pickable: true });
    const picked: MapPoint[] = [];
    fixture.componentInstance.picked.subscribe((p) => {
      picked.push(p);
      fixture.componentRef.setInput('point', p);
    });
    const click = async (clientX: number) => {
      el.querySelector('.map')!.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX, clientY: 300 }));
      await fixture.whenStable();
    };
    await click(400);
    await click(500);
    await click(500);
    // 100 px right of the pin is a shorter distance after every click, yet still far more than a street.
    const first = picked[1].longitude - picked[0].longitude;
    const second = picked[2].longitude - picked[1].longitude;
    expect(first).toBeGreaterThan(0.1);
    expect(first / second).toBeCloseTo(8, 0);
  });
});
