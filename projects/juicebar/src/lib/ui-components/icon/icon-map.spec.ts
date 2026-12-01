import {MatIconPipe} from '../../core/modules/main/sidebar/sidebar.component';
import {materialIconFor} from './icon.component';

describe('materialIconFor: the one map from the old Font Awesome names to Material icons', () => {
  it('maps the names the icon component had and the names the sidebar had', () => {
    expect(materialIconFor('fa-tags')).toBe('sell');
    expect(materialIconFor('fa-cash-register')).toBe('point_of_sale');
    expect(materialIconFor('fa-home')).toBe('home');
    expect(materialIconFor('fa-envelope')).toBe(new MatIconPipe().transform('fa-envelope'));
  });

  it('keeps a Material name as it is', () => {
    expect(materialIconFor('delete')).toBe('delete');
  });

  it('turns an unknown fa- name into its own name, or the fallback given', () => {
    expect(materialIconFor('fa-not-a-known-icon')).toBe('not_a_known_icon');
    expect(materialIconFor('fa-not-a-known-icon', 'circle')).toBe('circle');
  });

  it('gives the sidebar its icons as before: mapped, else circle, and other names as they are', () => {
    const pipe = new MatIconPipe();
    expect(pipe.transform('fa-users')).toBe('people');
    expect(pipe.transform('fa-not-a-known-icon')).toBe('circle');
    expect(pipe.transform('sell')).toBe('sell');
  });
});
