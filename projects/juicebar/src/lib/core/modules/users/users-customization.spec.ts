import { inject, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { USERS_CUSTOMIZATION, UsersCustomization } from '../../../config/base-app.config';
import { injectUsersListingSwitches, injectUsersOptions } from './users-customization';

const SYSTEM_TITLE = new InjectionToken<string>('SYSTEM_TITLE');

describe('injectUsersOptions: the project\'s users options', () => {
  function options(customization: UsersCustomization | null, title = 'Intranet') {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: SYSTEM_TITLE, useValue: title },
        ...(customization ? [{ provide: USERS_CUSTOMIZATION, useValue: customization }] : []),
      ],
    });
    return TestBed.runInInjectionContext(() => injectUsersOptions());
  }

  it('has none without provideUsers options', () => {
    expect(options(null)).toEqual({});
    expect(options({})).toEqual({});
  });

  it('gives the options as they were written', () => {
    expect(options({ options: { hidePassword: true } })).toEqual({ hidePassword: true });
  });

  it('works options given as a function out when asked, with what the project injects', () => {
    const customization: UsersCustomization = {
      options: () => ({ hidePassword: inject(SYSTEM_TITLE) === 'Intranet' }),
    };
    expect(options(customization, 'Intranet')).toEqual({ hidePassword: true });
    expect(options(customization, 'Shop')).toEqual({ hidePassword: false });
  });

  it('gives the project\'s list switches, the ones for some users only where they say so', () => {
    const everyone = { label: 'Guests', term: { property: 'guest', term: 'true' } };
    const some = { label: 'Demo', term: { property: 'demo', term: 'true' }, visible: () => inject(SYSTEM_TITLE) === 'Intranet' };
    const switches = (title: string) => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          { provide: SYSTEM_TITLE, useValue: title },
          { provide: USERS_CUSTOMIZATION, useValue: { listingSwitches: [everyone, some] } },
        ],
      });
      return TestBed.runInInjectionContext(() => injectUsersListingSwitches()).map(listingSwitch => listingSwitch.label);
    };
    expect(switches('Intranet')).toEqual(['Guests', 'Demo']);
    expect(switches('Shop')).toEqual(['Guests']);
  });
});
