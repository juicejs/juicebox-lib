import {Pipe, PipeTransform} from '@angular/core';

/** A name with the first letter of each word, and of each part after a hyphen, in capitals: "anna-maria von berg" → "Anna-Maria Von Berg" */
@Pipe({name: 'properCase'})
export class ProperCasePipe implements PipeTransform {
    transform(value: string): string {
        if (!value) return value;
        return value.replace(/\S+/g, word =>
            word.replace(/^.|(?<=-)\w/g, char => char.toUpperCase())
        );
    }
}
