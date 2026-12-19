import { bootstrapApplication } from '@angular/platform-browser';
import { Preview } from './app/preview/preview.component';

if (new URLSearchParams(location.search).has('mobile') && self === top) {
  const template = document.querySelector<HTMLTemplateElement>('#phone')!;
  const frame = template.content.querySelector('iframe')!;
  const fullWidth = template.content.querySelector('a')!;
  frame.src = fullWidth.href = location.pathname;
  document.body.replaceChildren(template.content);
} else {
  bootstrapApplication(Preview).catch(console.error);
}
