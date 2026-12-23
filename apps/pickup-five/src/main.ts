import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app.component';

bootstrapApplication(App, appConfig).catch((err) => console.error(err));
if ('serviceWorker' in navigator)
  void navigator.serviceWorker.register('/pickup-five/sw.js').catch(() => undefined);
