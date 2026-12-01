import {TestBed} from '@angular/core/testing';
import {ChannelService} from './channel.service';
import {ConfigurationService} from './configuration.service';
import {Juice} from './juice.service';
import {JuiceboxService} from './Juicebox.service';

describe('ChannelService', () => {
  function setup(user: unknown = {}) {
    const getByKey = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        {provide: Juice, useValue: {request: vi.fn()}},
        {provide: JuiceboxService, useValue: {getUser: () => user}},
        {provide: ConfigurationService, useValue: {getByKey, getBySchema: vi.fn()}},
      ],
    });
    return {service: TestBed.inject(ChannelService), getByKey};
  }

  const MAPPING = {success: true, payload: {options: {allowedChannelLocales: {'carlstahl:channel:germany': {allowedLocale: ['de_DE', 'en_GB']}}}}};

  it('keeps channel:mapping once read', async () => {
    const {service, getByKey} = setup();
    getByKey.mockResolvedValue(MAPPING);
    expect(await service.getAllowedLocalesFromChannel('carlstahl:channel:germany')).toEqual(['de_DE', 'en_GB']);
    await service.getAllowedLocalesFromChannel('carlstahl:channel:germany');
    expect(getByKey).toHaveBeenCalledTimes(1);
  });

  it('reads channel:mapping again after a failed or refused read', async () => {
    const {service, getByKey} = setup();
    getByKey.mockRejectedValueOnce(new Error('500')).mockResolvedValueOnce({success: false}).mockResolvedValue(MAPPING);
    expect(await service.getAllowedLocalesFromChannel('carlstahl:channel:germany')).toEqual([]);
    expect(await service.getAllowedLocalesFromChannel('carlstahl:channel:germany')).toEqual([]);
    expect(await service.getAllowedLocalesFromChannel('carlstahl:channel:germany')).toEqual(['de_DE', 'en_GB']);
    expect(getByKey).toHaveBeenCalledTimes(3);
  });

  it('allows every channel to a user without channel access, none with an empty list', () => {
    expect(setup({attributes: {}}).service.isChannelAllowed('carlstahl:channel:germany', 'update')).toBe(true);
    TestBed.resetTestingModule();
    expect(setup({attributes: {channelAccess: []}}).service.isChannelAllowed('carlstahl:channel:germany')).toBe(false);
  });

  it('allows a channel only with the permission asked for', () => {
    const {service} = setup({attributes: {channelAccess: [{key: 'carlstahl:channel:germany', permissions: {read: true}}]}});
    expect(service.isChannelAllowed('carlstahl:channel:germany', 'read')).toBe(true);
    expect(service.isChannelAllowed('carlstahl:channel:germany', 'update')).toBe(false);
    expect(service.isChannelAllowed('carlstahl:channel:austria', 'read')).toBe(false);
  });
});
