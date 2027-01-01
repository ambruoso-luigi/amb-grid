import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Injector, runInInjectionContext } from '@angular/core';
import { AMB } from 'amb-grid';
import { INITIAL_POSITIONS } from './portfolio-seed.ts';
import { SimulatedMarketFeed } from './simulated-market-feed.service.ts';

vi.mock('amb-grid', () => ({ AMB: {
  LookupDialog: class { close() {} destroy() {} },
  table: vi.fn(),
  lookup: vi.fn(),
  multifieldLookup: () => ({
    masterColumn: options => options,
    dependentColumn: (field, options) => ({ field, ...options }),
  }),
  formatters: { calculation: () => () => '' },
  validators: { custom: () => () => true },
} }));

describe('SimulatedMarketFeed', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('emits after 900 ms and advances at most four unique held instruments', () => {
    const feed = new SimulatedMarketFeed();
    const ids = INITIAL_POSITIONS.slice(0, 6).map((row) => row.instrumentId);
    const before = feed.quoteFor(ids[0]).price;
    const history = [...feed.historyFor(ids[0])];
    const events = [];
    const subscription = feed.ticks(() => ['', ids[0], ids[0], ...ids.slice(1)]).subscribe((event) => events.push(event));
    vi.advanceTimersByTime(899);
    expect(events).toHaveLength(0);
    vi.advanceTimersByTime(1);
    expect(events[0].instrumentIds).toEqual(ids.slice(0, 4));
    expect(feed.quoteFor(ids[0]).price).not.toBe(before);
    expect(feed.historyFor(ids[0])).toEqual([...history.slice(1), feed.quoteFor(ids[0]).price]);
    vi.advanceTimersByTime(900);
    expect(events[1].instrumentIds).toEqual([ids[4], ids[5], ids[0], ids[1]]);
    subscription.unsubscribe();
  });

  it('pauses and resumes without resetting market state or rotation', () => {
    const feed = new SimulatedMarketFeed();
    const ids = INITIAL_POSITIONS.slice(0, 6).map((row) => row.instrumentId);
    const events = [];
    const stream = feed.ticks(() => ids);
    let subscription = stream.subscribe((event) => events.push(event));
    vi.advanceTimersByTime(900);
    const pausedQuote = feed.quoteFor(ids[0]).price;
    const pausedHistory = [...feed.historyFor(ids[0])];
    subscription.unsubscribe();
    vi.advanceTimersByTime(9000);
    expect(events).toHaveLength(1);
    expect(feed.quoteFor(ids[0]).price).toBe(pausedQuote);
    expect(feed.historyFor(ids[0])).toEqual(pausedHistory);
    subscription = stream.subscribe((event) => events.push(event));
    vi.advanceTimersByTime(900);
    expect(events[1].instrumentIds).toEqual([ids[4], ids[5], ids[0], ids[1]]);
    expect(feed.quoteFor(ids[0]).price).not.toBe(pausedQuote);
    subscription.unsubscribe();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('uses the current holdings, ignores empty lists and releases its interval', () => {
    const feed = new SimulatedMarketFeed();
    const ids = INITIAL_POSITIONS.slice(0, 5).map((row) => row.instrumentId);
    let held = [];
    const events = [];
    const subscription = feed.ticks(() => held).subscribe((event) => events.push(event));
    vi.advanceTimersByTime(1800);
    expect(events).toHaveLength(0);
    held = [ids[0], ids[1]];
    vi.advanceTimersByTime(900);
    expect(events[0].instrumentIds).toEqual(held);
    held = [ids[4]];
    vi.advanceTimersByTime(900);
    expect(events[1].instrumentIds).toEqual([ids[4]]);
    subscription.unsubscribe();
    vi.advanceTimersByTime(1800);
    expect(events).toHaveLength(2);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('keeps one component subscription across pause, visibility and destruction', async () => {
    const { PortfolioGridComponent } = await import('./portfolio-grid.component.ts');
    const document = { hidden: false, addEventListener: vi.fn(), removeEventListener: vi.fn() };
    vi.stubGlobal('document', document);
    const feed = new SimulatedMarketFeed();
    const ticks = vi.spyOn(feed, 'ticks');
    const injector = Injector.create({ providers: [{ provide: SimulatedMarketFeed, useValue: feed }] });
    const component = runInInjectionContext(injector, () => new PortfolioGridComponent());
    const rows = INITIAL_POSITIONS.slice(0, 5);
    const listeners = new Map();
    const grid = {
      getData: () => rows, recalc: vi.fn(), destroy: vi.fn(),
      on: vi.fn((event, callback) => listeners.set(event, callback)),
      off: vi.fn((event, callback) => { if (listeners.get(event) === callback) listeners.delete(event); }),
    };
    AMB.table.mockReturnValue(grid);
    component.gridHost = { nativeElement: {} };
    const refresh = vi.spyOn(component, 'refreshLiveCells').mockImplementation(() => {});

    component.ngAfterViewInit();
    expect(vi.getTimerCount()).toBe(0);
    component.toggleMarket();
    component.toggleMarket(); // Starting before tableBuilt must remain blocked.
    component.onVisibilityChange();
    component.startFeed();
    expect(vi.getTimerCount()).toBe(0);
    expect(ticks).not.toHaveBeenCalled();
    const tableBuilt = listeners.get('tableBuilt');
    expect(tableBuilt).toBeTypeOf('function');
    tableBuilt();
    component.startFeed();
    component.startFeed();
    tableBuilt();
    expect(vi.getTimerCount()).toBe(1);
    expect(ticks).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(900);
    expect(refresh).toHaveBeenCalledTimes(4);
    expect(grid.recalc).toHaveBeenCalledTimes(1);
    document.hidden = true;
    component.onVisibilityChange();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(1800);
    expect(grid.recalc).toHaveBeenCalledTimes(1);
    component.toggleMarket(); // Paused while hidden.
    document.hidden = false;
    component.onVisibilityChange();
    expect(vi.getTimerCount()).toBe(0);
    component.toggleMarket();
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(900);
    expect(grid.recalc).toHaveBeenCalledTimes(2);
    component.ngOnDestroy();
    expect(component.gridReady).toBe(false);
    expect(grid.off).toHaveBeenCalledWith('tableBuilt', tableBuilt);
    expect(listeners.has('tableBuilt')).toBe(false);
    expect(grid.destroy).toHaveBeenCalledOnce();
    expect(document.removeEventListener).toHaveBeenCalledWith('visibilitychange', component.onVisibilityChange);
    expect(vi.getTimerCount()).toBe(0);
    tableBuilt(); // A previously queued readiness callback must stay obsolete.
    component.onVisibilityChange();
    expect(component.gridReady).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(900);
    expect(grid.recalc).toHaveBeenCalledTimes(2);
  });
});
