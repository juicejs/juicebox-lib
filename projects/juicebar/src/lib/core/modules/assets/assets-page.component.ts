import {Component, inject, OnInit} from '@angular/core';
import {JuiceboxService} from '../../shared/services/Juicebox.service';
import {AssetsTranslationPipe} from './i18n/assets.translation';

/**
 * The old juicebox's Assets page: its asset pages were removed in 2022, and the sidebar entry has opened a page with
 * nothing but the breadcrumb since. Kept as it was, for the projects that still show the entry.
 */
@Component({
  selector: 'app-assets-page',
  template: '',
  providers: [AssetsTranslationPipe],
})
export class AssetsPageComponent implements OnInit {
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(AssetsTranslationPipe);

  ngOnInit(): void {
    this.juicebox.navigationEvent({location: this.i18n.transform('assets'), subject: null, link: '/main/assets'});
  }
}
