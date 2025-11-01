import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { BoxService } from './box.service';

export function trimValidator(control: AbstractControl): ValidationErrors | null {
  if (!control.value) return null;
  
  const trimmed = control.value.trim();
  if (trimmed !== control.value) {
    return { trim: true };
  }
  
  return null;
}

export function formatValidator(control: AbstractControl): ValidationErrors | null {
  if (!control.value) return null;
  
  const result = BoxService.validateFormat(control.value);
  
  if (!result.valid) {
    return { 
      format: { 
        message: result.error 
      } 
    };
  }
  
  return null;
}

export function maxLengthTrimValidator(maxLength: number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    if (!control.value) return null;
    
    const trimmed = control.value.trim();
    if (trimmed.length > maxLength) {
      return { 
        maxlength: { 
          requiredLength: maxLength,
          actualLength: trimmed.length 
        } 
      };
    }
    
    return null;
  };
}
