import { Injectable, signal } from '@angular/core';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
  timeout?: number;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private counter = 0;
  messages = signal<ToastMessage[]>([]);

  show(text: string, type: ToastMessage['type']='info', timeout=3000) {
    const id = ++this.counter;
    const msg: ToastMessage = { id, type, text, timeout };
    this.messages.update(list => [...list, msg]);
    if (timeout > 0) {
      setTimeout(()=> this.dismiss(id), timeout);
    }
  }

  success(t: string, timeout=2500) { this.show(t, 'success', timeout); }
  error(t: string, timeout=4000) { this.show(t, 'error', timeout); }
  info(t: string, timeout=3000) { this.show(t, 'info', timeout); }

  dismiss(id: number) {
    this.messages.update(list => list.filter(m => m.id !== id));
  }
  clear() { this.messages.set([]); }
}
