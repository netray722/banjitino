import { Component, ElementRef, inject, viewChild } from '@angular/core';
import { DevicePreferences } from '../device-preferences';
import { BackStack } from '../navigation/back-stack';
import { SportIcon } from '../sport-icon/sport-icon.component';

@Component({
  imports: [SportIcon],
  selector: 'app-preferences',
  styleUrl: './preferences.component.scss',
  templateUrl: './preferences.component.html',
})
export class Preferences {
  protected readonly device = inject(DevicePreferences);
  private readonly stack = inject(BackStack);
  private readonly panel = viewChild.required<ElementRef<HTMLDialogElement>>('panel');

  async open(menu: HTMLElement, avatar: HTMLButtonElement) {
    menu.hidePopover();
    await this.stack.settled();
    if (!avatar.isConnected) return;
    avatar.focus({ preventScroll: true });
    this.panel().nativeElement.showModal();
  }
}
