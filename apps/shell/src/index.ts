import { startShell } from './shell';
import { federationLoader } from './loader';
startShell(
  document.querySelector('nav')!,
  document.querySelector('main')!,
  federationLoader(),
);
