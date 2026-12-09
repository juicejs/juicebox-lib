import {TestBed} from '@angular/core/testing';
import {FormControl} from '@angular/forms';
import {EmailDomainsService} from './email-domains.service';
import {Juice} from './juice.service';

describe('EmailDomainsService: the e-mail domains a backend allows', () => {
  function setup(answers: Record<string, unknown>) {
    const request = vi.fn(async (_service: string, method: string) => answers[method]);
    TestBed.configureTestingModule({providers: [{provide: Juice, useValue: {request}}]});
    return {service: TestBed.inject(EmailDomainsService), request};
  }

  it('allows every address on a backend without the configuration, and asks nothing about single addresses', async () => {
    for (const answer of [{success: false}, false, {success: true, payload: null}, {success: true, payload: {options: {domains: []}}}]) {
      TestBed.resetTestingModule();
      const {service, request} = setup({getByKey: answer});
      await service.load();
      expect(service.validator(new FormControl('anyone@example.org'))).toBeNull();
      expect(request).toHaveBeenCalledTimes(1);
    }
  });

  it('reads the configuration once, and allows the domains it names whatever their case', async () => {
    const {service, request} = setup({getByKey: {success: true, payload: {options: {domains: ['Feuerwehr.de']}}}});
    await service.load();
    await service.load();
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith('juicebox:configuration:service', 'getByKey', ['users:allowed-email-domains']);
    expect(service.validator(new FormControl(' Chief@FEUERWEHR.de '))).toBeNull();
    expect(service.validator(new FormControl(''))).toBeNull();
    expect(service.validator(new FormControl('chief@example.org'))).toEqual({emailDomain: true});
  });

  it('asks the backend about one address outside the domains, after a pause, and lets it through once approved', async () => {
    vi.useFakeTimers();
    try {
      const {service, request} = setup({
        getByKey: {success: true, payload: {options: {domains: ['feuerwehr.de']}}},
        isEmailApproved: {success: true, payload: true},
      });
      await service.load();
      const control = new FormControl('guest@example.org', service.validator);
      expect(control.errors).toEqual({emailDomain: true});
      await vi.advanceTimersByTimeAsync(400);
      expect(request).toHaveBeenCalledWith('users', 'isEmailApproved', ['guest@example.org']);
      expect(control.errors).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
