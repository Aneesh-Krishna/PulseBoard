import { definePreview } from '@storybook/react-vite'
import addonDocs from '@storybook/addon-docs';

// The app's Tailwind + shadcn styles (and the Inter font). Without this,
// stories render unstyled. main.tsx imports it for the app; this is the
// Storybook equivalent.
import '../src/index.css';

export default definePreview({
  addons: [addonDocs()],
  parameters: {
    controls: {
      matchers: {
       color: /(background|color)$/i,
       date: /Date$/i,
      },
    },
  },
});
