import {inject, Pipe, PipeTransform} from '@angular/core';
import {PasswordPolicyService} from './password-policy.service';

/** A password field's `passwordPolicy` error as the text for the rule it misses */
@Pipe({name: 'passwordPolicyMessage'})
export class PasswordPolicyMessagePipe implements PipeTransform {
    private readonly passwordPolicy = inject(PasswordPolicyService);

    transform(error: {rule?: string} | null | undefined): string {
        return this.passwordPolicy.message(error);
    }
}
